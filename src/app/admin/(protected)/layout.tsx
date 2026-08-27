import Link from "next/link";
import { requireAdminPage } from "@/lib/auth-page";

const nav = [
  { href: "/admin", label: "ダッシュボード" },
  { href: "/admin/referrals", label: "紹介URL" },
  { href: "/admin/sales", label: "売上" },
  { href: "/admin/base", label: "BASE連携" },
];

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdminPage();

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-emerald-700">
              Biohana Affiliate
            </p>
            <h1 className="text-lg font-semibold">管理画面</h1>
          </div>
          <nav className="flex flex-wrap items-center gap-2 text-sm">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-md px-3 py-1.5 text-stone-700 hover:bg-stone-100"
              >
                {item.label}
              </Link>
            ))}
            <form action="/api/admin/logout" method="post">
              <button
                type="submit"
                className="rounded-md px-3 py-1.5 text-stone-500 hover:bg-stone-100"
              >
                ログアウト
              </button>
            </form>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
