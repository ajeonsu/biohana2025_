"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { suggestNextCode } from "@/lib/referrals";

export function IssueReferralForm({ existingCodes }: { existingCodes: string[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const suggested = suggestNextCode(existingCodes);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/admin/agencies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        agency_name: fd.get("agency_name"),
        representative_name: fd.get("representative_name"),
        email: fd.get("email"),
        referral_code: String(fd.get("referral_code") || "").trim() || undefined,
        base_item_url: String(fd.get("base_item_url") || "").trim() || undefined,
      }),
    });
    const json = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(json.error || "URLの発行に失敗しました");
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="rounded-md bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
      >
        {open ? "フォームを閉じる" : "新しい紹介URLを発行"}
      </button>

      {open && (
        <form onSubmit={onSubmit} className="mt-4 grid gap-3 sm:grid-cols-2">
          {error && (
            <p className="sm:col-span-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          <label className="text-sm">
            代理店名 *
            <input
              name="agency_name"
              required
              className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2"
            />
          </label>
          <label className="text-sm">
            担当者名 *
            <input
              name="representative_name"
              required
              className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2"
            />
          </label>
          <label className="text-sm">
            メールアドレス *
            <input
              name="email"
              type="email"
              required
              className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2"
            />
          </label>
          <label className="text-sm">
            紹介コード（任意）
            <input
              name="referral_code"
              placeholder={suggested}
              className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2 font-mono"
            />
            <span className="mt-1 block text-xs text-stone-500">
              空欄の場合は自動発行（例: {suggested}）。スペース不可。
            </span>
          </label>
          <label className="text-sm sm:col-span-2">
            BASE商品URL（任意・代理店専用）
            <input
              name="base_item_url"
              type="url"
              placeholder="https://tetsuchokin.base.shop/items/..."
              className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2 font-mono text-xs"
            />
            <span className="mt-1 block text-xs text-stone-500">
              同一商品の複製URLを登録すると、注文の商品IDで代理店を確実に判別できます（クーポン不要）。
            </span>
          </label>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="rounded-md bg-stone-900 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {loading ? "発行中…" : "URLを発行"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
