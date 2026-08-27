import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAdmin } from "@/lib/auth";
import { syncBaseOrders } from "@/lib/base/sync";

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }

  let daysBack = 90;
  try {
    const body = await req.json();
    if (typeof body?.daysBack === "number") daysBack = body.daysBack;
  } catch {
    // empty body ok
  }

  try {
    const result = await syncBaseOrders({ daysBack });
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Sync failed" },
      { status: 500 }
    );
  }
}
