import { notFound } from "next/navigation";
import {
  fetchSalesSince,
  withAgencyStats,
  dashboardStats,
} from "@/lib/admin-data";
import { createClient } from "@/lib/supabase/server";
import { dedicatedUrl, formatJstDateTime, monthsAgo, yen } from "@/lib/referrals";
import { MonthlyChart } from "@/components/MonthlyChart";
import { EditAgencyForm } from "@/components/EditAgencyForm";
import type { Agency } from "@/lib/types";

function statusLabel(status: string) {
  return status === "active" ? "有効" : "停止中";
}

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

export default async function AgencyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("agencies")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) notFound();
  const agency = data as Agency;
  const sales = await fetchSalesSince(supabase, monthsAgo(120));
  const [stats] = withAgencyStats([agency], sales);
  const mine = sales.filter((s) => s.referral_code === agency.referral_code);
  const chart = dashboardStats([agency], mine).chart;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">{agency.agency_name}</h2>
        <p className="font-mono text-sm text-stone-500">
          {dedicatedUrl(agency.referral_code)}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "状態", value: statusLabel(agency.status) },
          { label: "今月の売上", value: yen(stats.month_sales) },
          { label: "累計売上", value: yen(stats.cumulative_sales) },
          { label: "注文数", value: String(stats.order_count) },
        ].map((c) => (
          <div
            key={c.label}
            className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
          >
            <p className="text-xs text-stone-500">{c.label}</p>
            <p className="mt-1 text-lg font-semibold">{c.value}</p>
          </div>
        ))}
      </div>

      <EditAgencyForm agency={agency} />

      <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
        <h3 className="text-sm font-semibold">月次売上</h3>
        <div className="mt-4 h-56">
          <MonthlyChart data={chart} />
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b bg-stone-50 text-xs text-stone-500">
            <tr>
              <th className="px-3 py-2">日時</th>
              <th className="px-3 py-2">注文番号</th>
              <th className="px-3 py-2">商品</th>
              <th className="px-3 py-2">金額</th>
              <th className="px-3 py-2">状態</th>
            </tr>
          </thead>
          <tbody>
            {mine.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-stone-500">
                  この代理店の売上はまだありません。
                </td>
              </tr>
            )}
            {mine.map((s) => (
              <tr key={s.id} className="border-b border-stone-100">
                <td className="px-3 py-2 whitespace-nowrap">
                  {formatJstDateTime(s.sale_date)}
                </td>
                <td className="px-3 py-2 font-mono text-xs">{s.order_number}</td>
                <td className="px-3 py-2">{s.product_name}</td>
                <td className="px-3 py-2">{yen(s.sale_amount)}</td>
                <td className="px-3 py-2">{orderStatusLabel(s.order_status)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
