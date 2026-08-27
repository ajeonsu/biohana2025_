import { Suspense } from "react";
import AdminLoginPage from "./login-form";

export default function Page() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">読み込み中…</div>}>
      <AdminLoginPage />
    </Suspense>
  );
}
