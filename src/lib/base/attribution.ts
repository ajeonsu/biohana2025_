import type { BaseOrderDetail, BaseOrderListItem } from "./client";

const TRACKING_KEYS =
  /ref|utm|referr|landing|source|campaign|remark|comment|note|memo|備考|メモ|url|coupon|discount|割引|クーポン/i;

/** Default click→order attribution window (BASE drops ?ref= at checkout). */
export const REFERRAL_CLICK_WINDOW_MS = 7 * 86400_000;

export type ReferralClickRow = {
  id: string;
  referral_code: string;
  clicked_at: string;
};

/** Extract agency referral code from BASE order payload (URL params, remarks, UTM, discounts). */
export function extractReferralCode(
  order: BaseOrderListItem | BaseOrderDetail,
  knownCodes: Set<string>
): string | null {
  const blobs = collectCandidateStrings(order);

  for (const text of blobs.priority) {
    const fromQs = parseRefFromText(text);
    if (fromQs && knownCodes.has(fromQs)) return fromQs;
  }

  for (const text of blobs.all) {
    const fromQs = parseRefFromText(text);
    if (fromQs && knownCodes.has(fromQs)) return fromQs;
  }

  for (const text of blobs.priority) {
    const bare = text.match(/\b([A-Z]{1,4}\d{3,6})\b/i);
    if (bare?.[1]) {
      const c = bare[1].toUpperCase();
      if (knownCodes.has(c)) return c;
    }
  }

  return null;
}

export function baseItemIdFromUrl(url: string): string | null {
  const m = url.match(/\/items\/(\d+)/i);
  return m?.[1] ?? null;
}

/** Match order line items to agency-specific BASE product URLs. */
export function matchAgencyByItemUrl(
  order: BaseOrderDetail | BaseOrderListItem,
  agencies: Array<{ referral_code: string; base_item_url: string | null }>
): string | null {
  const itemIds = new Set<string>();
  const items = (order as BaseOrderDetail).order_items || [];
  for (const item of items) {
    const row = item as Record<string, unknown>;
    for (const key of ["item_id", "item_key", "product_id", "id"]) {
      const v = row[key];
      if (v != null && String(v).match(/^\d+$/)) itemIds.add(String(v));
    }
    const link = row.url ?? row.item_url;
    if (typeof link === "string") {
      const id = baseItemIdFromUrl(link);
      if (id) itemIds.add(id);
    }
  }

  for (const a of agencies) {
    const url = a.base_item_url?.trim();
    if (!url) continue;
    const id = baseItemIdFromUrl(url);
    if (id && itemIds.has(id)) return a.referral_code.toUpperCase();
  }
  return null;
}

/**
 * Last-click attribution when BASE checkout drops query params.
 * Picks the newest unused click at or before the order time within the window.
 */
export function matchReferralClick(
  orderedAt: Date,
  clicks: ReferralClickRow[],
  knownCodes: Set<string>,
  usedClickIds: Set<string>,
  windowMs: number = REFERRAL_CLICK_WINDOW_MS
): { code: string; clickId: string } | null {
  const orderedMs = orderedAt.getTime();
  if (Number.isNaN(orderedMs)) return null;

  let best: ReferralClickRow | null = null;
  let bestTs = -Infinity;

  for (const click of clicks) {
    if (usedClickIds.has(click.id)) continue;
    const code = click.referral_code.toUpperCase();
    if (!knownCodes.has(code)) continue;
    const ts = new Date(click.clicked_at).getTime();
    if (Number.isNaN(ts)) continue;
    if (ts > orderedMs) continue;
    if (orderedMs - ts > windowMs) continue;
    if (ts >= bestTs) {
      best = click;
      bestTs = ts;
    }
  }

  if (!best) return null;
  return { code: best.referral_code.toUpperCase(), clickId: best.id };
}

function parseRefFromText(text: string): string | null {
  const refQs = text.match(/[?&]ref=([A-Za-z0-9_-]{2,32})/i);
  if (refQs?.[1]) return refQs[1].toUpperCase();
  const utm = text.match(/[?&]utm_campaign=([A-Za-z0-9_-]{2,32})/i);
  if (utm?.[1]) return utm[1].toUpperCase();
  return null;
}

function collectCandidateStrings(order: BaseOrderDetail | BaseOrderListItem) {
  const priority: string[] = [];
  const all: string[] = [];

  function walk(obj: unknown, depth = 0) {
    if (depth > 12 || obj == null) return;
    if (typeof obj === "string") {
      const s = obj.trim();
      if (s) all.push(s);
      return;
    }
    if (Array.isArray(obj)) {
      for (const item of obj) walk(item, depth + 1);
      return;
    }
    if (typeof obj === "object") {
      for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
        if (typeof val === "string") {
          const s = val.trim();
          if (!s) continue;
          all.push(s);
          if (
            TRACKING_KEYS.test(key) ||
            s.includes("ref=") ||
            s.includes("utm_")
          ) {
            priority.push(s);
          }
        } else if (typeof val === "number" || typeof val === "boolean") {
          // ignore scalars
        } else {
          walk(val, depth + 1);
        }
      }
    }
  }

  walk(order);
  return { priority, all };
}
