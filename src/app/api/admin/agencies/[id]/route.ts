import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireAdmin } from "@/lib/auth";

const patchSchema = z.object({
  agency_name: z.string().min(1).optional(),
  representative_name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  status: z.enum(["active", "suspended"]).optional(),
  base_item_url: z.string().max(500).optional().nullable(),
});

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params;
    const { supabase } = await requireAdmin();
    const body = patchSchema.safeParse(await req.json());
    if (!body.success) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }

    const updates: Record<string, string | null> = {};
    if (body.data.agency_name) updates.agency_name = body.data.agency_name.trim();
    if (body.data.representative_name) {
      updates.representative_name = body.data.representative_name.trim();
    }
    if (body.data.email) updates.email = body.data.email.trim();
    if (body.data.status) updates.status = body.data.status;
    if (body.data.base_item_url !== undefined) {
      const itemUrl = body.data.base_item_url?.trim();
      if (itemUrl) {
        try {
          new URL(itemUrl);
        } catch {
          return NextResponse.json({ error: "Invalid BASE product URL" }, { status: 400 });
        }
        updates.base_item_url = itemUrl;
      } else {
        updates.base_item_url = null;
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("agencies")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ agency: data });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }
}
