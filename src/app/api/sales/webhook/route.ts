import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/admin";

/**
 * POST /api/sales/webhook
 * Header: x-webhook-secret: SALES_WEBHOOK_SECRET
 *
 * Body example:
 * {
 *   "order_number": "ORD-1001",
 *   "sale_date": "2026-08-04T10:00:00+09:00",
 *   "referral_code": "BH0001",   // optional if cookie/session known; prefer explicit
 *   "product_name": "OPAL 30days",
 *   "sale_amount": 5980,
 *   "order_status": "completed"
 * }
 *
 * Wire this to your EC order-complete webhook once Biohana confirms the platform.
 */
const schema = z.object({
  order_number: z.string().min(1),
  sale_date: z.string().optional(),
  referral_code: z.string().min(1),
  product_name: z.string().optional(),
  sale_amount: z.number(),
  order_status: z
    .enum(["completed", "pending", "cancelled", "refunded"])
    .optional(),
});

export async function POST(req: NextRequest) {
  const secret = req.headers.get("x-webhook-secret");
  if (!secret || secret !== process.env.SALES_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const payload = parsed.data;
  const code = payload.referral_code.trim().toUpperCase();
  const supabase = createServiceClient();

  const { data: agency } = await supabase
    .from("agencies")
    .select("id, status")
    .eq("referral_code", code)
    .maybeSingle();

  if (!agency) {
    return NextResponse.json({ error: "Unknown referral code" }, { status: 404 });
  }

  // Still record sales for suspended agencies (historical integrity), but flag via status on agency
  const { data, error } = await supabase
    .from("sales")
    .upsert(
      {
        order_number: payload.order_number,
        sale_date: payload.sale_date || new Date().toISOString(),
        agency_id: agency.id,
        referral_code: code,
        product_name: payload.product_name || "",
        sale_amount: payload.sale_amount,
        order_status: payload.order_status || "completed",
        raw_payload: payload,
      },
      { onConflict: "order_number" }
    )
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, sale: data });
}
