import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/admin";
import { getBaseConfig } from "@/lib/base/config";

/** LP Buy → BASE with referral tracking query params (no coupon). */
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
  const { data: agency } = await supabase
    .from("agencies")
    .select("id, status, referral_code, base_item_url")
    .eq("referral_code", code)
    .maybeSingle();

  if (!agency || agency.status !== "active") {
    return NextResponse.json({ error: "Unknown or inactive code" }, { status: 404 });
  }

  let target: URL;
  try {
    const base =
      (agency.base_item_url as string | null)?.trim() ||
      getBaseConfig().productUrl;
    target = new URL(base);
  } catch {
    return NextResponse.json({ error: "Invalid product URL" }, { status: 500 });
  }

  target.searchParams.set("ref", code);
  target.searchParams.set("utm_source", "biohana_affiliate");
  target.searchParams.set("utm_medium", "referral");
  target.searchParams.set("utm_campaign", code);

  return NextResponse.redirect(target.toString(), 302);
}
