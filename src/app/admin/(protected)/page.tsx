import {
  dashboardStats,
  fetchAgencies,
  fetchSalesSince,
} from "@/lib/admin-data";
import { createClient } from "@/lib/supabase/server";
import { monthsAgo, yen } from "@/lib/referrals";
import { MonthlyChart } from "@/components/MonthlyChart";

export default async function AdminDashboardPage() {
  const supabase = await createClient();
  const agencies = await fetchAgencies(supabase);
  const sales = await fetchSalesSince(supabase, monthsAgo(6));
  const stats = dashboardStats(agencies, sales);

  const cards = [
    { label: "今月の売上", value: yen(stats.monthTotal) },
    { label: "今月の注文数", value: String(stats.monthOrders) },
    { label: "登録代理店数", value: String(stats.agencyCount) },
    { label: "発行済み紹介URL", value: String(stats.issuedUrls) },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">ダッシュボード</h2>
        <p className="text-sm text-stone-500">
          biohana2025.com の紹介URL別売上概要
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div
            key={c.label}
            className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
          >
            <p className="text-xs text-stone-500">{c.label}</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
        <h3 className="text-sm font-semibold">月次売上（直近6ヶ月）</h3>
        <div className="mt-4 h-64">
          <MonthlyChart data={stats.chart} />
        </div>
      </div>
    </div>
  );
}
