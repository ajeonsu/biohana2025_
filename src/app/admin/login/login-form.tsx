"use client";

import { createClient } from "@/lib/supabase/client";
import { FormEvent, useState } from "react";
import { useSearchParams } from "next/navigation";

export default function AdminLoginPage() {
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    params.get("error") === "not_admin"
      ? "このアカウントは管理者として登録されていません。Supabaseで admin_users に追加してください。"
      : null
  );
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { data, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (authError) {
      setLoading(false);
      setError(authError.message);
      return;
    }

    await supabase.auth.getSession();

    if (!data.session) {
      setLoading(false);
      setError("ログインは成功しましたがセッションを作成できませんでした。");
      return;
    }

    const next = params.get("next") || "/admin";
    window.location.assign(next);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-100 px-4">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm rounded-xl border border-stone-200 bg-white p-6 shadow-sm"
      >
        <p className="text-xs font-medium uppercase tracking-wide text-emerald-700">
          Biohana
        </p>
        <h1 className="mt-1 text-xl font-semibold">管理者ログイン</h1>
        <p className="mt-1 text-sm text-stone-500">
          運営者専用です。代理店はログインできません。
        </p>
        <p className="mt-2 text-xs text-stone-400">
          Chromeの「漏洩したパスワード」警告が出た場合は「閉じる」を押してください（Googleの表示です）。
        </p>

        {error && (
          <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <label className="mt-4 block text-sm font-medium">
          メールアドレス
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2"
          />
        </label>
        <label className="mt-3 block text-sm font-medium">
          パスワード
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2"
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="mt-5 w-full rounded-md bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
        >
          {loading ? "ログイン中…" : "ログイン"}
        </button>
      </form>
    </div>
  );
}
