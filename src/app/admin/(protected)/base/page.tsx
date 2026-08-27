import { getStoredToken } from "@/lib/base/client";
import { getBaseConfig } from "@/lib/base/config";
import { BaseConnectActions } from "@/components/BaseConnectActions";

export default async function BaseAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; error?: string }>;
}) {
  const sp = await searchParams;
  let connected = false;
  let updatedAt: string | null = null;
  let configError: string | null = null;
  let redirectUri = "";
  let productUrl = "";

  try {
    const cfg = getBaseConfig();
    redirectUri = cfg.redirectUri;
    productUrl = cfg.productUrl;
  } catch (e) {
    configError = e instanceof Error ? e.message : "BASE環境変数が不足しています";
  }

  try {
    const token = await getStoredToken();
    connected = Boolean(token?.access_token);
    updatedAt = token?.updated_at ?? null;
  } catch (e) {
    configError =
      configError ||
      (e instanceof Error ? e.message : "base_tokens を読み取れませんでした");
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">BASE連携</h2>
        <p className="mt-1 text-sm text-stone-600">
          BiohanaのBASEショップを接続し、注文を売上へ取り込みます。権限：ショップ／商品／注文の閲覧。
        </p>
      </div>

      {sp.connected === "1" && (
        <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          BASEショップの認証に成功しました。注文同期ができます。
        </p>
      )}
      {sp.error && (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          連携エラー: {sp.error}
        </p>
      )}
      {configError && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          設定が必要です: {configError}。未実行の場合は Supabase で{" "}
          <code className="rounded bg-white px-1">supabase/schema_base.sql</code>{" "}
          を実行してください。
        </p>
      )}

      <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-sm">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-stone-500">状態</dt>
            <dd className="font-medium">
              {connected ? (
                <span className="text-emerald-700">接続済み</span>
              ) : (
                <span className="text-stone-700">未接続</span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-stone-500">トークン更新日時</dt>
            <dd className="font-medium">
              {updatedAt ? new Date(updatedAt).toLocaleString("ja-JP") : "—"}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-stone-500">
              コールバックURL（BASE Developers と完全一致必須）
            </dt>
            <dd className="break-all font-mono text-xs">{redirectUri || "—"}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-stone-500">LP購入URL（BASE_PRODUCT_URL）</dt>
            <dd className="break-all font-mono text-xs">{productUrl || "—"}</dd>
          </div>
        </dl>

        <BaseConnectActions connected={connected} disabled={Boolean(configError)} />
      </div>

      <div className="rounded-lg border border-stone-200 bg-white p-4 text-sm text-stone-700 shadow-sm">
        <h3 className="font-semibold text-stone-900">連携手順</h3>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>
            <a
              className="text-emerald-700 underline"
              href="https://developers.thebase.in/apps/9806"
              target="_blank"
              rel="noreferrer"
            >
              BASE Developers アプリ 9806
            </a>{" "}
            のコールバックURLが上記と一致していることを確認します。
          </li>
          <li>
            <strong>BASEショップを接続</strong> をクリックし、ショップ管理者として承認します。
          </li>
          <li>
            BASE管理画面 → 設定 → 外部連携 で、アプリが接続済みになっていることを確認します。
          </li>
          <li>
            <strong>注文を同期</strong> をクリックします。紹介コード（例:{" "}
            <code>BH0001</code>）が注文備考などに含まれる注文が売上に入ります。
          </li>
        </ol>
        <p className="mt-3 text-stone-500">
          購入ボタンは紹介コード付きURLへリダイレクトします。同期時に注文データから
          <code className="mx-1">ref</code>
          / UTM / 備考を読み取ります。BASE側にパラメータが残らない場合は、代理店ごとのBASE商品URL（別商品リンク）を登録してください。
        </p>
      </div>
    </div>
  );
}
