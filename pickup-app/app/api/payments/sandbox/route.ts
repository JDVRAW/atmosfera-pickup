import { body, route } from "@/lib/server/http";
import { HttpError } from "@/lib/server/auth";
import { useStripe } from "@/lib/server/env";
import { markPaid, publicOrder } from "@/lib/server/orders";
import { repo } from "@/lib/server/repo";

/**
 * Sandbox payment simulator. Only exists while Stripe keys are absent.
 * No card data is ever collected: the client picks a named test outcome.
 */
export const POST = route(async (req: Request) => {
  if (useStripe()) throw new HttpError(404, "Not found");
  const { orderId, method, outcome } = await body<{ orderId: string; method: string; outcome?: "approve" | "decline" }>(req);
  const order = await repo().getOrder(String(orderId));
  if (!order || order.payment.provider !== "sandbox") throw new HttpError(404, "Order not found");
  if (outcome === "decline") throw new HttpError(402, "Your card was declined. Try another payment method.", "card_declined");
  const allowed = ["apple_pay", "google_pay", "card"];
  return { order: publicOrder(await markPaid(order.id, allowed.includes(method) ? method : "card")) };
});
