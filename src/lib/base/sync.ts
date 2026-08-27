import { createServiceClient } from "@/lib/supabase/admin";
import {
  fetchOrderDetail,
  fetchOrdersPage,
  type BaseOrderDetail,
  type BaseOrderListItem,
} from "./client";
import { extractReferralCode, matchAgencyByItemUrl } from "./attribution";

function mapOrderStatus(order: BaseOrderListItem | BaseOrderDetail):
  | "completed"
  | "pending"
  | "cancelled"
  | "refunded" {
  const raw = String(
    order.dispatch_status ?? order.payment ?? order.status ?? ""
  ).toLowerCase();
  if (raw.includes("cancel") || raw === "cancelled") return "cancelled";
  if (raw.includes("refund")) return "refunded";
  if (raw.includes("unpaid") || raw.includes("pending")) return "pending";
  return "completed";
}

function productNameFrom(detail: BaseOrderDetail): string {
  const items = detail.order_items || [];
  if (!items.length) return "BASE order";
  return items
    .map((i) => i.title || i.item_title || "item")
    .filter(Boolean)
    .join(", ");
}

export type SyncResult = {
  fetched: number;
  upserted: number;
  skippedNoRef: number;
  skippedUnknownRef: number;
  errors: string[];
};

export async function syncBaseOrders(options?: {
  daysBack?: number;
  maxPages?: number;
}): Promise<SyncResult> {
  const daysBack = options?.daysBack ?? 90;
  const maxPages = options?.maxPages ?? 10;
  const startOrdered = Math.floor((Date.now() - daysBack * 86400_000) / 1000);
  const endOrdered = Math.floor(Date.now() / 1000);

  const supabase = createServiceClient();
  const result: SyncResult = {
    fetched: 0,
    upserted: 0,
    skippedNoRef: 0,
    skippedUnknownRef: 0,
    errors: [],
  };

  const { data: agencies } = await supabase
    .from("agencies")
    .select("id, referral_code, base_item_url");
  const knownCodes = new Set(
    (agencies || []).map((a) => a.referral_code.toUpperCase())
  );
  const byCode = new Map(
    (agencies || []).map((a) => [a.referral_code.toUpperCase(), a.id as string])
  );
  const agencyRows = (agencies || []).map((a) => ({
    referral_code: a.referral_code,
    base_item_url: (a.base_item_url as string | null) ?? null,
  }));

  let offset = 0;
  const limit = 50;

  for (let page = 0; page < maxPages; page++) {
    const list = await fetchOrdersPage({
      limit,
      offset,
      startOrdered,
      endOrdered,
    });
    const orders = list.orders || [];
    if (!orders.length) break;

    result.fetched += orders.length;

    for (const summary of orders) {
      const uniqueKey = summary.unique_key;
      if (!uniqueKey) continue;

      try {
        let detail: BaseOrderDetail = summary;
        try {
          detail = await fetchOrderDetail(uniqueKey);
        } catch {
          // list payload may be enough
        }

        const ref =
          extractReferralCode(detail, knownCodes) ||
          extractReferralCode(summary, knownCodes) ||
          matchAgencyByItemUrl(detail, agencyRows) ||
          matchAgencyByItemUrl(summary, agencyRows);
        if (!ref) {
          result.skippedNoRef += 1;
          continue;
        }

        const agencyId = byCode.get(ref) ?? null;
        if (!agencyId) {
          result.skippedUnknownRef += 1;
          continue;
        }

        const saleDate = summary.ordered
          ? new Date(summary.ordered * 1000).toISOString()
          : new Date().toISOString();

        const amount =
          typeof detail.total === "number"
            ? detail.total
            : typeof summary.total === "number"
              ? summary.total
              : 0;

        const { error } = await supabase.from("sales").upsert(
          {
            order_number: `BASE-${uniqueKey}`,
            sale_date: saleDate,
            agency_id: agencyId,
            referral_code: ref,
            product_name: productNameFrom(detail),
            sale_amount: amount,
            order_status: mapOrderStatus(detail),
            raw_payload: detail,
          },
          { onConflict: "order_number" }
        );

        if (error) {
          result.errors.push(`${uniqueKey}: ${error.message}`);
        } else {
          result.upserted += 1;
        }
      } catch (e) {
        result.errors.push(
          `${uniqueKey}: ${e instanceof Error ? e.message : String(e)}`
        );
      }
    }

    if (orders.length < limit) break;
    offset += limit;
  }

  return result;
}
