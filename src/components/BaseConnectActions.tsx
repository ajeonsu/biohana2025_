"use client";

import { useState } from "react";

export function BaseConnectActions({
  connected,
  disabled,
}: {
  connected: boolean;
  disabled?: boolean;
}) {
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function syncOrders() {
    setSyncing(true);
    setMessage(null);
    try {
      const res = await fetch("/api/base/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ daysBack: 90 }),
      });
      const json = await res.json();
      if (!res.ok) {
        setMessage(json.error || "同期に失敗しました");
        return;
      }
      const r = json.result;
      setMessage(
        `取得 ${r.fetched}件 / 保存 ${r.upserted}件` +
          (r.attributedViaClick
            ? `（うちクリック紐付け ${r.attributedViaClick}件）`
            : "") +
          ` / 紹介なし ${r.skippedNoRef}件 / 不明コード ${r.skippedUnknownRef}件` +
          (r.errors?.length ? ` / エラー: ${r.errors.slice(0, 3).join("; ")}` : "")
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "同期に失敗しました");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <a
        href="/api/base/authorize"
        className={`rounded-md px-4 py-2 text-sm font-medium text-white ${
          disabled
            ? "pointer-events-none bg-stone-300"
            : "bg-emerald-700 hover:bg-emerald-800"
        }`}
      >
        {connected ? "BASEショップを再接続" : "BASEショップを接続"}
      </a>
      <button
        type="button"
        onClick={syncOrders}
        disabled={disabled || !connected || syncing}
        className="rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-800 hover:bg-stone-50 disabled:opacity-50"
      >
        {syncing ? "同期中…" : "注文を同期（90日）"}
      </button>
      {message && <p className="w-full text-sm text-stone-600">{message}</p>}
    </div>
  );
}
