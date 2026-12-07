import { getBaseConfig } from "./config";
import { createServiceClient } from "@/lib/supabase/admin";

export type BaseTokenRow = {
  id: string;
  shop_label: string;
  access_token: string;
  refresh_token: string | null;
  expires_at: string | null;
  updated_at: string;
};

type TokenResponse = {
  access_token: string;
  token_type?: string;
  expires_in?: number;
  refresh_token?: string;
  scope?: string;
};

const SHOP_LABEL = "default";

export function buildAuthorizeUrl(state: string) {
  const { apiBase, clientId, redirectUri, scope } = getBaseConfig();
  const u = new URL(`${apiBase}/oauth/authorize`);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("client_id", clientId);
  u.searchParams.set("redirect_uri", redirectUri);
  u.searchParams.set("scope", scope);
  u.searchParams.set("state", state);
  return u.toString();
}

async function postToken(body: Record<string, string>): Promise<TokenResponse> {
  const { apiBase } = getBaseConfig();
  const res = await fetch(`${apiBase}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body),
    cache: "no-store",
  });
  const json = (await res.json()) as TokenResponse & {
    error?: string;
    error_description?: string;
  };
  if (!res.ok || !json.access_token) {
    throw new Error(
      json.error_description || json.error || `Token exchange failed (${res.status})`
    );
  }
  return json;
}

export async function exchangeCodeForToken(code: string) {
  const { clientId, clientSecret, redirectUri } = getBaseConfig();
  return postToken({
    grant_type: "authorization_code",
    client_id: clientId,
    client_secret: clientSecret,
    code,
    redirect_uri: redirectUri,
  });
}

export async function refreshAccessToken(refreshToken: string) {
  const { clientId, clientSecret } = getBaseConfig();
  return postToken({
    grant_type: "refresh_token",
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
  });
}

export async function saveTokens(token: TokenResponse) {
  const supabase = createServiceClient();
  const expiresAt =
    typeof token.expires_in === "number"
      ? new Date(Date.now() + token.expires_in * 1000).toISOString()
      : null;

  const { error } = await supabase.from("base_tokens").upsert(
    {
      shop_label: SHOP_LABEL,
      access_token: token.access_token,
      refresh_token: token.refresh_token ?? null,
      expires_at: expiresAt,
      raw_payload: token,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "shop_label" }
  );

  if (error) throw new Error(error.message);
}

export async function getStoredToken(): Promise<BaseTokenRow | null> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("base_tokens")
    .select("id, shop_label, access_token, refresh_token, expires_at, updated_at")
    .eq("shop_label", SHOP_LABEL)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

/** Returns a valid access token, refreshing if near expiry. */
export async function getValidAccessToken(): Promise<string> {
  const row = await getStoredToken();
  if (!row?.access_token) {
    throw new Error("BASE is not connected. Open Admin → BASE and connect the shop.");
  }

  const expiresSoon =
    row.expires_at &&
    new Date(row.expires_at).getTime() < Date.now() + 60_000;

  if (!expiresSoon) return row.access_token;

  if (!row.refresh_token) return row.access_token;

  const refreshed = await refreshAccessToken(row.refresh_token);
  await saveTokens({
    ...refreshed,
    refresh_token: refreshed.refresh_token || row.refresh_token,
  });
  return refreshed.access_token;
}

export async function baseGet<T>(
  path: string,
  query: Record<string, string | number | undefined> = {}
): Promise<T> {
  const { apiBase } = getBaseConfig();
  const accessToken = await getValidAccessToken();
  const u = new URL(`${apiBase}${path.startsWith("/") ? path : `/${path}`}`);
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== "") u.searchParams.set(k, String(v));
  }

  // BASE accepts Bearer; query-string access_token often returns "invalid"
  const res = await fetch(u.toString(), {
    cache: "no-store",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const json = (await res.json()) as T & {
    error?: string;
    error_description?: string;
  };
  if (!res.ok || (json as { error?: string }).error) {
    throw new Error(
      (json as { error_description?: string }).error_description ||
        (json as { error?: string }).error ||
        `BASE API ${path} failed (${res.status})`
    );
  }
  return json;
}

export type BaseOrderListItem = {
  unique_key?: string;
  ordered?: number;
  total?: number;
  payment?: string;
  dispatch_status?: number | string;
  remark?: string;
  add_comment?: string;
  [key: string]: unknown;
};

export type BaseOrderDetail = BaseOrderListItem & {
  order_items?: Array<{
    title?: string;
    item_title?: string;
    price?: number;
    amount?: number;
    [key: string]: unknown;
  }>;
};

/** BASE docs: start_ordered / end_ordered are `yyyy-mm-dd` (or with time), not unix. */
export function toBaseOrderedDate(input: Date | number | string): string {
  if (typeof input === "string" && /^\d{4}-\d{2}-\d{2}/.test(input)) {
    return input.slice(0, 19).replace("T", " ");
  }
  const d = input instanceof Date ? input : new Date(input);
  // BASE shops are JP; format calendar date in Asia/Tokyo.
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  return `${y}-${m}-${day}`;
}

export async function fetchOrdersPage(opts: {
  limit?: number;
  offset?: number;
  /** `yyyy-mm-dd` or Date/unix ms/sec — converted for BASE */
  startOrdered?: number | string | Date;
  endOrdered?: number | string | Date;
}) {
  const start =
    opts.startOrdered === undefined
      ? undefined
      : toBaseOrderedDate(
          typeof opts.startOrdered === "number" && opts.startOrdered < 1e12
            ? opts.startOrdered * 1000
            : opts.startOrdered
        );
  const end =
    opts.endOrdered === undefined
      ? undefined
      : toBaseOrderedDate(
          typeof opts.endOrdered === "number" && opts.endOrdered < 1e12
            ? opts.endOrdered * 1000
            : opts.endOrdered
        );

  return baseGet<{ orders?: BaseOrderListItem[] }>("/orders", {
    limit: opts.limit ?? 50,
    offset: opts.offset ?? 0,
    start_ordered: start,
    end_ordered: end,
  });
}

export async function fetchOrderDetail(uniqueKey: string) {
  const raw = await baseGet<{ order?: BaseOrderDetail } & BaseOrderDetail>(
    `/orders/detail/${encodeURIComponent(uniqueKey)}`
  );
  // BASE wraps detail as `{ order: { ... } }`
  return (raw.order ?? raw) as BaseOrderDetail;
}
