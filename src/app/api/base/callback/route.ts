import { NextRequest, NextResponse } from "next/server";
import { exchangeCodeForToken, saveTokens } from "@/lib/base/client";

function adminRedirect(path: string, req: NextRequest) {
  const base =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    req.nextUrl.origin;
  return NextResponse.redirect(new URL(path, base));
}

/**
 * OAuth callback registered in BASE Developers:
 * https://biohana2025.com/api/base/callback
 * (or http://localhost:3000/api/base/callback for local)
 */
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const error = req.nextUrl.searchParams.get("error");
  const cookieState = req.cookies.get("base_oauth_state")?.value;

  if (error) {
    return adminRedirect(
      `/admin/base?error=${encodeURIComponent(error)}`,
      req
    );
  }

  if (!code) {
    return adminRedirect("/admin/base?error=missing_code", req);
  }

  if (!state || !cookieState || state !== cookieState) {
    return adminRedirect("/admin/base?error=invalid_state", req);
  }

  try {
    const token = await exchangeCodeForToken(code);
    await saveTokens(token);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "token_failed";
    return adminRedirect(`/admin/base?error=${encodeURIComponent(msg)}`, req);
  }

  const res = adminRedirect("/admin/base?connected=1", req);
  res.cookies.set("base_oauth_state", "", { path: "/", maxAge: 0 });
  return res;
}
