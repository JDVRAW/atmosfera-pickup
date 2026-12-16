import { body, route } from "@/lib/server/http";
import { HttpError } from "@/lib/server/auth";
import { useStripe } from "@/lib/server/env";
import { publicOrder, verifyStripePayment } from "@/lib/server/orders";

export const POST = route(async (req: Request) => {
  if (!useStripe()) throw new HttpError(404, "Not found");
  const { orderId } = await body<{ orderId: string }>(req);
  return { order: publicOrder(await verifyStripePayment(String(orderId))) };
});
