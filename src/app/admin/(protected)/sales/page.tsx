import { Suspense } from "react";
import {
  fetchAgencies,
  fetchSalesSince,
  salesToCsv,
} from "@/lib/admin-data";
import { createClient } from "@/lib/supabase/server";
import { dedicatedUrl, formatJstDateTime, jstMonthKey, monthsAgo, yen } from "@/lib/referrals";
import { SalesFilters } from "@/components/SalesFilters";
import Link from "next/link";

type Search = {
  month?: string;
  agency?: string;
  code?: string;
  status?: string;
};

function orderStatusLabel(status: string) {
  switch (status) {
    case "completed":
      return "完了";
    case "pending":
      return "保留";
    case "cancelled":
      return "キャンセル";
    case "refunded":
      return "返金";
    default:
      return status;
  }
}

export default async function SalesPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const sp = await searchParams;
  const supabase = await createClient();
  const agencies = await fetchAgencies(supabase);
  const sales = await fetchSalesSince(supabase, monthsAgo(120));

  const agencyMap = new Map(agencies.map((a) => [a.referral_code, a]));

  let filtered = sales;
  if (sp.month) {
    filtered = filtered.filter((s) => jstMonthKey(s.sale_date) === sp.month);
  }
  if (sp.agency) {
    const codes = agencies
      .filter((a) => a.agency_name.toLowerCase().includes(sp.agency!.toLowerCase()))
      .map((a) => a.referral_code);
    filtered = filtered.filter((s) => codes.includes(s.referral_code));
  }
  if (sp.code) {
    filtered = filtered.filter((s) =>
      s.referral_code.toLowerCase().includes(sp.code!.toLowerCase())
    );
  }
  if (sp.status) {
    filtered = filtered.filter((s) => s.order_status === sp.status);
  }

  const rows = filtered.map((s) => {
    const agency = agencyMap.get(s.referral_code);
    return {
      ...s,
      agency_name: agency?.agency_name || "（不明）",
      dedicated_url: dedicatedUrl(s.referral_code),
    };
  });

  const total = rows
    .filter((r) => r.order_status === "completed")
    .reduce((sum, r) => sum + r.sale_amount, 0);
  const orderCount = rows.filter((r) => r.order_status === "completed").length;

  const csv = salesToCsv(rows);
  const csvHref = `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`;

  const months = Array.from(
    new Set(sales.map((s) => jstMonthKey(s.sale_date)))
  )
    .sort()
    .reverse();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">売上一覧</h2>
          <p className="text-sm text-stone-500">
            月・代理店名・紹介コード・注文ステータスで絞り込めます。
          </p>
        </div>
        <a
          href={csvHref}
          download={`biohana-sales-${sp.month || "all"}.csv`}
          className="rounded-md bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          CSV出力
        </a>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-stone-500">合計売上（絞り込み・完了のみ）</p>
          <p className="mt-1 text-2xl font-semibold">{yen(total)}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-stone-500">注文数（絞り込み・完了のみ）</p>
          <p className="mt-1 text-2xl font-semibold">{orderCount}</p>
        </div>
      </div>

      <Suspense fallback={<div className="text-sm text-stone-500">読み込み中…</div>}>
        <SalesFilters months={months} />
      </Suspense>

      <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b bg-stone-50 text-xs text-stone-500">
            <tr>
              <th className="px-3 py-2">売上日時</th>
              <th className="px-3 py-2">注文番号</th>
              <th className="px-3 py-2">代理店</th>
              <th className="px-3 py-2">コード</th>
              <th className="px-3 py-2">URL</th>
              <th className="px-3 py-2">商品</th>
              <th className="px-3 py-2">金額</th>
              <th className="px-3 py-2">状態</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-8 text-center text-stone-500">
                  条件に一致する売上がありません。
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-stone-100">
                <td className="px-3 py-2 whitespace-nowrap">
                  {formatJstDateTime(r.sale_date)}
                </td>
                <td className="px-3 py-2 font-mono text-xs">{r.order_number}</td>
                <td className="px-3 py-2">{r.agency_name}</td>
                <td className="px-3 py-2 font-mono text-xs">{r.referral_code}</td>
                <td className="max-w-[160px] truncate px-3 py-2 font-mono text-xs">
                  {r.dedicated_url}
                </td>
                <td className="px-3 py-2">{r.product_name}</td>
                <td className="px-3 py-2 whitespace-nowrap">{yen(r.sale_amount)}</td>
                <td className="px-3 py-2">{orderStatusLabel(r.order_status)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-stone-500">
        代理店の詳細は{" "}
        <Link href="/admin/referrals" className="underline">
          紹介URL
        </Link>{" "}
        から確認できます。
      </p>
    </div>
  );
}
