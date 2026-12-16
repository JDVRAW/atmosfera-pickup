import { publicOrder } from "@/lib/server/orders";
import { repo } from "@/lib/server/repo";
import { sse } from "@/lib/server/sse";

export const dynamic = "force-dynamic";

/** Live order status. Fires the moment staff move the order in the dashboard. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return sse(req, `order:${id}`, async () => {
    const order = await repo().getOrder(id);
    return order ? { order: publicOrder(order) } : { error: "not_found" };
  });
}
