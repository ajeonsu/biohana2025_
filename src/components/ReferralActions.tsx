"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ReferralActions({
  id,
  url,
  status,
}: {
  id: string;
  url: string;
  status: string;
}) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);

  async function copyUrl() {
    await navigator.clipboard.writeText(url);
    setMsg("URLをコピーしました");
    setTimeout(() => setMsg(null), 1500);
  }

  async function setStatus(next: "active" | "suspended") {
    const res = await fetch(`/api/admin/agencies/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (!res.ok) {
      const j = await res.json();
      setMsg(j.error || "エラー");
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-1">
      <button type="button" onClick={copyUrl} className="text-left text-xs text-emerald-700 underline">
        URLをコピー
      </button>
      {status === "active" ? (
        <button
          type="button"
          onClick={() => setStatus("suspended")}
          className="text-left text-xs text-amber-700 underline"
        >
          URLを停止
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setStatus("active")}
          className="text-left text-xs text-emerald-700 underline"
        >
          URLを再開
        </button>
      )}
      {msg && <span className="text-[10px] text-stone-500">{msg}</span>}
    </div>
  );
}
