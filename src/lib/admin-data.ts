import type { Agency, Sale } from "@/lib/types";
import {
  dedicatedUrl,
  formatJstDateTime,
  monthKey,
  monthsAgo,
  startOfMonth,
  yen,
} from "@/lib/referrals";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function fetchAgencies(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("agencies")
    .select("*")
    .order("issued_at", { ascending: false });
  if (error) throw error;
  return (data || []) as Agency[];
}

export async function fetchSalesSince(supabase: SupabaseClient, since: Date) {
  const { data, error } = await supabase
    .from("sales")
    .select("*")
    .gte("sale_date", since.toISOString())
    .order("sale_date", { ascending: false });
  if (error) throw error;
  return (data || []).map((s) => ({
    ...s,
    sale_amount: Number(s.sale_amount),
  })) as Sale[];
}

export function completedOnly(sales: Sale[]) {
  return sales.filter((s) => s.order_status === "completed");
}

export function withAgencyStats(agencies: Agency[], sales: Sale[]) {
  const monthStart = startOfMonth().toISOString();
  return agencies.map((a) => {
    const mine = sales.filter((s) => s.referral_code === a.referral_code);
    const completed = completedOnly(mine);
    return {
      ...a,
      dedicated_url: dedicatedUrl(a.referral_code),
      cumulative_sales: completed.reduce((sum, s) => sum + s.sale_amount, 0),
      order_count: completed.length,
      month_sales: completed
        .filter((s) => s.sale_date >= monthStart)
        .reduce((sum, s) => sum + s.sale_amount, 0),
    };
  });
}

export function dashboardStats(agencies: Agency[], sales: Sale[]) {
  const monthStart = startOfMonth().toISOString();
  const monthSales = completedOnly(sales).filter((s) => s.sale_date >= monthStart);
  const issued = agencies.length;
  const active = agencies.filter((a) => a.status === "active").length;

  const chartStart = monthsAgo(5);
  const buckets: Record<string, number> = {};
  for (let i = 0; i < 6; i++) {
    const d = monthsAgo(5 - i);
    buckets[monthKey(d)] = 0;
  }
  for (const s of completedOnly(sales)) {
    const d = new Date(s.sale_date);
    if (d < chartStart) continue;
    const k = monthKey(d);
    if (k in buckets) buckets[k] += s.sale_amount;
  }

  return {
    monthTotal: monthSales.reduce((s, x) => s + x.sale_amount, 0),
    monthOrders: monthSales.length,
    agencyCount: agencies.length,
    issuedUrls: issued,
    activeUrls: active,
    chart: Object.entries(buckets).map(([month, total]) => ({ month, total })),
    yen,
  };
}

export function salesToCsv(
  rows: Array<{
    sale_date: string;
    order_number: string;
    agency_name: string;
    referral_code: string;
    dedicated_url: string;
    product_name: string;
    sale_amount: number;
    order_status: string;
  }>
) {
  const header = [
    "売上日時",
    "注文番号",
    "代理店名",
    "紹介コード",
    "専用URL",
    "商品名",
    "売上金額",
    "注文ステータス",
  ];
  const escape = (v: string | number) => {
    const s = String(v ?? "");
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const lines = [
    header.join(","),
    ...rows.map((r) =>
      [
        formatJstDateTime(r.sale_date),
        r.order_number,
        r.agency_name,
        r.referral_code,
        r.dedicated_url,
        r.product_name,
        r.sale_amount,
        r.order_status,
      ]
        .map(escape)
        .join(",")
    ),
  ];
  return "\uFEFF" + lines.join("\n");
}
