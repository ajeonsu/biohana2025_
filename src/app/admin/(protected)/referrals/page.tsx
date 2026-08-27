import Link from "next/link";
import {
  fetchAgencies,
  fetchSalesSince,
  withAgencyStats,
} from "@/lib/admin-data";
import { createClient } from "@/lib/supabase/server";
import { monthsAgo, yen } from "@/lib/referrals";
import { ReferralActions } from "@/components/ReferralActions";
import { IssueReferralForm } from "@/components/IssueReferralForm";

function statusLabel(status: string) {
  return status === "active" ? "有効" : "停止中";
}

export default async function ReferralsPage() {
  const supabase = await createClient();
  const agencies = await fetchAgencies(supabase);
  const sales = await fetchSalesSince(supabase, monthsAgo(120));
  const rows = withAgencyStats(agencies, sales);
  const codes = agencies.map((a) => a.referral_code);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">紹介URL管理</h2>
          <p className="text-sm text-stone-500">
            代理店ごとの専用URLを発行・管理します。削除ではなく停止で運用します。
          </p>
        </div>
      </div>

      <IssueReferralForm existingCodes={codes} />

      <div className="rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm text-stone-700">
        <p className="font-semibold text-stone-900">売上の紐付け（クーポン不要）</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            お客様は紹介URL → LP → 購入ボタン。ボタンは自動で
            <code className="rounded bg-white px-1">ref</code> 付きBASE商品URLへ送ります。
          </li>
          <li>
            注文同期時、BASE注文データ内の <code>ref</code> / UTM /
            備考などから紹介コードを読み取ります。
          </li>
          <li>
            <strong>確実に区別したい場合（任意）:</strong>{" "}
            代理店ごとにBASEで別商品URL（同一商品の複製）を作成し、発行時に「BASE商品URL」欄へ登録してください。
          </li>
        </ul>
      </div>

      <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs text-stone-500">
            <tr>
              <th className="px-3 py-2">代理店名</th>
              <th className="px-3 py-2">担当者</th>
              <th className="px-3 py-2">コード</th>
              <th className="px-3 py-2">専用URL</th>
              <th className="px-3 py-2">発行日</th>
              <th className="px-3 py-2">状態</th>
              <th className="px-3 py-2">累計売上</th>
              <th className="px-3 py-2">操作</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-8 text-center text-stone-500">
                  まだ代理店がありません。上のフォームから最初の紹介URLを発行してください。
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-stone-100 align-top">
                <td className="px-3 py-3 font-medium">{r.agency_name}</td>
                <td className="px-3 py-3">{r.representative_name}</td>
                <td className="px-3 py-3 font-mono text-xs">{r.referral_code}</td>
                <td className="max-w-[220px] truncate px-3 py-3 font-mono text-xs">
                  {r.dedicated_url}
                </td>
                <td className="px-3 py-3 whitespace-nowrap text-xs">
                  {new Date(r.issued_at).toLocaleDateString("ja-JP")}
                </td>
                <td className="px-3 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      r.status === "active"
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-stone-200 text-stone-700"
                    }`}
                  >
                    {statusLabel(r.status)}
                  </span>
                </td>
                <td className="px-3 py-3 whitespace-nowrap">{yen(r.cumulative_sales)}</td>
                <td className="px-3 py-3">
                  <ReferralActions
                    id={r.id}
                    url={r.dedicated_url}
                    status={r.status}
                  />
                  <Link
                    href={`/admin/referrals/${r.id}`}
                    className="mt-1 block text-xs text-emerald-700 underline"
                  >
                    詳細を見る
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
