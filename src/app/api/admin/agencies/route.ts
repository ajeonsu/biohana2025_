import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireAdmin } from "@/lib/auth";
import {
  normalizeReferralCode,
  suggestNextCode,
  validateReferralCode,
  dedicatedUrl,
} from "@/lib/referrals";

const createSchema = z.object({
  agency_name: z.string().min(1),
  representative_name: z.string().min(1),
  email: z.string().email(),
  referral_code: z.string().optional(),
  base_item_url: z.string().max(500).optional(),
});

export async function GET() {
  try {
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase
      .from("agencies")
      .select("*")
      .order("issued_at", { ascending: false });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({
      agencies: (data || []).map((a) => ({
        ...a,
        dedicated_url: dedicatedUrl(a.referral_code),
      })),
    });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }
}

export async function POST(req: NextRequest) {
  try {
  const { supabase } = await requireAdmin();
  const body = createSchema.safeParse(await req.json());
  if (!body.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const { data: existing } = await supabase.from("agencies").select("referral_code");
  const codes = (existing || []).map((r) => r.referral_code as string);

  const code = body.data.referral_code
    ? normalizeReferralCode(body.data.referral_code)
    : suggestNextCode(codes);

  const validation = validateReferralCode(code);
  if (validation) {
    return NextResponse.json({ error: validation }, { status: 400 });
  }

  if (codes.map((c) => c.toUpperCase()).includes(code)) {
    return NextResponse.json({ error: "Referral code already exists" }, { status: 409 });
  }

  const itemUrl = body.data.base_item_url?.trim();
  if (itemUrl) {
    try {
      new URL(itemUrl);
    } catch {
      return NextResponse.json({ error: "Invalid BASE product URL" }, { status: 400 });
    }
  }

  const { data, error } = await supabase
    .from("agencies")
    .insert({
      agency_name: body.data.agency_name.trim(),
      representative_name: body.data.representative_name.trim(),
      email: body.data.email.trim(),
      referral_code: code,
      base_item_url: itemUrl || null,
      status: "active",
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    agency: { ...data, dedicated_url: dedicatedUrl(data.referral_code) },
  });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }
}
