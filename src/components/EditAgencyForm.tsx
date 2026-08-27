"use client";

import type { Agency } from "@/lib/types";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function EditAgencyForm({ agency }: { agency: Agency }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setOk(false);
    const fd = new FormData(e.currentTarget);
    const res = await fetch(`/api/admin/agencies/${agency.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        agency_name: fd.get("agency_name"),
        representative_name: fd.get("representative_name"),
        email: fd.get("email"),
        base_item_url: String(fd.get("base_item_url") || "").trim() || null,
      }),
    });
    const json = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(json.error || "更新に失敗しました");
      return;
    }
    setOk(true);
    router.refresh();
  }

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
    >
      <h3 className="text-sm font-semibold">登録情報の編集</h3>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {ok && <p className="mt-2 text-sm text-emerald-700">保存しました。</p>}
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <label className="text-sm sm:col-span-3">
          BASE商品URL（任意）
          <input
            name="base_item_url"
            type="url"
            defaultValue={agency.base_item_url || ""}
            placeholder="https://tetsuchokin.base.shop/items/..."
            className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2 font-mono text-xs"
          />
        </label>
        <label className="text-sm">
          代理店名
          <input
            name="agency_name"
            defaultValue={agency.agency_name}
            required
            className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2"
          />
        </label>
        <label className="text-sm">
          担当者
          <input
            name="representative_name"
            defaultValue={agency.representative_name}
            required
            className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2"
          />
        </label>
        <label className="text-sm">
          メールアドレス
          <input
            name="email"
            type="email"
            defaultValue={agency.email}
            required
            className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2"
          />
        </label>
      </div>
      <p className="mt-2 text-xs text-stone-500">
        紹介コードは発行後に変更できません（過去売上との整合のため）。
      </p>
      <button
        type="submit"
        disabled={loading}
        className="mt-3 rounded-md bg-stone-900 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
      >
        {loading ? "保存中…" : "保存"}
      </button>
    </form>
  );
}
