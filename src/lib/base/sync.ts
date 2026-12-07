import { createServiceClient } from "@/lib/supabase/admin";
import {
  fetchOrderDetail,
  fetchOrdersPage,
  type BaseOrderDetail,
  type BaseOrderListItem,
} from "./client";
import {
  extractReferralCode,
  matchAgencyByItemUrl,
  matchReferralClick,
  REFERRAL_CLICK_WINDOW_MS,
  type ReferralClickRow,
} from "./attribution";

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
  attributedViaClick: number;
  errors: string[];
};

type PendingOrder = {
  uniqueKey: string;
  summary: BaseOrderListItem;
  detail: BaseOrderDetail;
  orderedAt: Date;
};

export async function syncBaseOrders(options?: {
  daysBack?: number;
  maxPages?: number;
  clickWindowMs?: number;
}): Promise<SyncResult> {
  const daysBack = options?.daysBack ?? 90;
  const maxPages = options?.maxPages ?? 10;
  const clickWindowMs = options?.clickWindowMs ?? REFERRAL_CLICK_WINDOW_MS;
  // BASE expects yyyy-mm-dd (not unix). Pad end by 1 day so "today" isn't cut off.
  const startOrdered = new Date(Date.now() - daysBack * 86400_000);
  const endOrdered = new Date(Date.now() + 86400_000);

  const supabase = createServiceClient();
  const result: SyncResult = {
    fetched: 0,
    upserted: 0,
    skippedNoRef: 0,
    skippedUnknownRef: 0,
    attributedViaClick: 0,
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

  const clickSince = new Date(
    Date.now() - daysBack * 86400_000 - clickWindowMs
  ).toISOString();
  const { data: clickRows } = await supabase
    .from("referral_clicks")
    .select("id, referral_code, clicked_at")
    .gte("clicked_at", clickSince)
    .order("clicked_at", { ascending: true });
  const clicks = (clickRows || []) as ReferralClickRow[];
  const usedClickIds = new Set<string>();

  const pending: PendingOrder[] = [];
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

        const orderedAt = summary.ordered
          ? new Date(summary.ordered * 1000)
          : new Date();

        pending.push({ uniqueKey, summary, detail, orderedAt });
      } catch (e) {
        result.errors.push(
          `${uniqueKey}: ${e instanceof Error ? e.message : String(e)}`
        );
      }
    }

    if (orders.length < limit) break;
    offset += limit;
  }

  // Oldest orders first so earlier purchases claim earlier clicks.
  pending.sort((a, b) => a.orderedAt.getTime() - b.orderedAt.getTime());

  for (const row of pending) {
    try {
      let viaClick = false;
      let ref =
        extractReferralCode(row.detail, knownCodes) ||
        extractReferralCode(row.summary, knownCodes) ||
        matchAgencyByItemUrl(row.detail, agencyRows) ||
        matchAgencyByItemUrl(row.summary, agencyRows);

      if (!ref) {
        const clickMatch = matchReferralClick(
          row.orderedAt,
          clicks,
          knownCodes,
          usedClickIds,
          clickWindowMs
        );
        if (clickMatch) {
          ref = clickMatch.code;
          usedClickIds.add(clickMatch.clickId);
          viaClick = true;
        }
      }

      if (!ref) {
        result.skippedNoRef += 1;
        continue;
      }

      const agencyId = byCode.get(ref) ?? null;
      if (!agencyId) {
        result.skippedUnknownRef += 1;
        continue;
      }

      const amount =
        typeof row.detail.total === "number"
          ? row.detail.total
          : typeof row.summary.total === "number"
            ? row.summary.total
            : 0;

      const { error } = await supabase.from("sales").upsert(
        {
          order_number: `BASE-${row.uniqueKey}`,
          sale_date: row.orderedAt.toISOString(),
          agency_id: agencyId,
          referral_code: ref,
          product_name: productNameFrom(row.detail),
          sale_amount: amount,
          order_status: mapOrderStatus(row.detail),
          raw_payload: row.detail,
        },
        { onConflict: "order_number" }
      );

      if (error) {
        result.errors.push(`${row.uniqueKey}: ${error.message}`);
      } else {
        result.upserted += 1;
        if (viaClick) result.attributedViaClick += 1;
      }
    } catch (e) {
      result.errors.push(
        `${row.uniqueKey}: ${e instanceof Error ? e.message : String(e)}`
      );
    }
  }

  return result;
}
