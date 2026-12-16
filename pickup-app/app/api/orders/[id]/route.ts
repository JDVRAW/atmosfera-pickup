import { route } from "@/lib/server/http";
import { HttpError } from "@/lib/server/auth";
import { publicOrder } from "@/lib/server/orders";
import { repo } from "@/lib/server/repo";

export const GET = route(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const order = await repo().getOrder((await ctx.params).id);
  if (!order) throw new HttpError(404, "Order not found");
  return { order: publicOrder(order) };
});
