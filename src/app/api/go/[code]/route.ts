import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/admin";
import { getBaseConfig } from "@/lib/base/config";

/** LP Buy → log click → BASE with referral tracking query params. */
export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ code: string }> }
) {
  const { code: raw } = await ctx.params;
  const code = raw.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{2,32}$/.test(code)) {
    return NextResponse.json({ error: "Invalid code" }, { status: 400 });
  }

  const supabase = createServiceClient();
  const { data: agency, error: dbError } = await supabase
    .from("agencies")
    .select("id, status, referral_code, base_item_url")
    .eq("referral_code", code)
    .maybeSingle();

  if (dbError) {
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }

  const active = agency && agency.status === "active";

  // Record the buy click for registered codes. BASE checkout drops ?ref=,
  // so sync attributes orders via this click window when the order payload has no code.
  // Await so serverless does not kill the insert before it lands.
  if (agency) {
    const ua = req.headers.get("user-agent")?.slice(0, 500) || null;
    const { error: clickError } = await supabase.from("referral_clicks").insert({
      referral_code: code,
      landing_path: req.nextUrl.pathname,
      user_agent: ua,
      clicked_at: new Date().toISOString(),
    });
    if (clickError) {
      console.error("[go] referral_clicks insert failed", clickError.message);
    }
  }

  let productBase: string;
  try {
    productBase =
      (active && (agency.base_item_url as string | null)?.trim()) ||
      getBaseConfig().productUrl;
    new URL(productBase);
  } catch {
    return NextResponse.json({ error: "Invalid product URL" }, { status: 500 });
  }

  const target = new URL(productBase);
  target.searchParams.set("ref", code);
  target.searchParams.set("utm_source", "biohana_affiliate");
  target.searchParams.set("utm_medium", "referral");
  target.searchParams.set("utm_campaign", code);

  if (!active) {
    target.searchParams.set("biohana_ref_status", "unregistered");
  }

  return NextResponse.redirect(target.toString(), 302);
}
