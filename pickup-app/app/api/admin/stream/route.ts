import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/auth";
import { can } from "@/lib/permissions";
import { repo } from "@/lib/server/repo";
import { sse } from "@/lib/server/sse";

export const dynamic = "force-dynamic";

/** Live order feed for the bar. */
export async function GET(req: Request) {
  const user = await currentUser();
  if (!can(user?.role, "orders.view")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const storeId = new URL(req.url).searchParams.get("store") || undefined;
  return sse(req, storeId ? `store:${storeId}` : "orders", async () => {
    const since = new Date(Date.now() - 36 * 3_600_000).toISOString();
    return { orders: (await repo().listOrders({ storeId, since })).filter((o) => o.status !== "pending_payment") };
  });
}
