"use client";

import { useRouter, useSearchParams } from "next/navigation";

export function SalesFilters({ months }: { months: string[] }) {
  const router = useRouter();
  const sp = useSearchParams();

  function update(key: string, value: string) {
    const next = new URLSearchParams(sp.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    router.push(`/admin/sales?${next.toString()}`);
  }

  return (
    <div className="grid gap-3 rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:grid-cols-4">
      <label className="text-sm">
        月
        <select
          className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2"
          value={sp.get("month") || ""}
          onChange={(e) => update("month", e.target.value)}
        >
          <option value="">すべて</option>
          {months.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        代理店名
        <input
          className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2"
          defaultValue={sp.get("agency") || ""}
          onBlur={(e) => update("agency", e.target.value.trim())}
          placeholder="部分一致…"
        />
      </label>
      <label className="text-sm">
        紹介コード
        <input
          className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2 font-mono"
          defaultValue={sp.get("code") || ""}
          onBlur={(e) => update("code", e.target.value.trim())}
          placeholder="BH0001"
        />
      </label>
      <label className="text-sm">
        注文ステータス
        <select
          className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2"
          value={sp.get("status") || ""}
          onChange={(e) => update("status", e.target.value)}
        >
          <option value="">すべて</option>
          <option value="completed">完了</option>
          <option value="pending">保留</option>
          <option value="cancelled">キャンセル</option>
          <option value="refunded">返金</option>
        </select>
      </label>
    </div>
  );
}
