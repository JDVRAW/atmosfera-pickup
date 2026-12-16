import { route } from "@/lib/server/http";
import { currentUser } from "@/lib/server/auth";
import { publicOrder } from "@/lib/server/orders";
import { repo } from "@/lib/server/repo";

/** Order history. Signed-in users get their account's orders; guests pass the ids saved on their device. */
export const GET = route(async (req: Request) => {
  const user = await currentUser();
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").filter(Boolean).slice(0, 30);
  const mine = user ? await repo().listOrders({ customerId: user.id, limit: 50 }) : [];
  const guest = (await Promise.all(ids.filter((id) => !mine.some((o) => o.id === id)).map((id) => repo().getOrder(id)))).filter((o) => !!o);
  const orders = [...mine, ...guest].filter((o) => o.status !== "pending_payment").sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { orders: orders.map(publicOrder) };
});
