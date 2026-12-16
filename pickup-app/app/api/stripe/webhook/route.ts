import { NextResponse } from "next/server";
import { env, useStripe } from "@/lib/server/env";
import { markPaid, stripe } from "@/lib/server/orders";
import { repo } from "@/lib/server/repo";

/** Stripe → server confirmation. Configure the endpoint for `payment_intent.succeeded`. */
export async function POST(req: Request) {
  if (!useStripe() || !env.stripeWebhookSecret) return NextResponse.json({ error: "Not configured" }, { status: 404 });
  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  let event;
  try {
    event = stripe().webhooks.constructEvent(await req.text(), signature, env.stripeWebhookSecret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }
  if (event.type === "payment_intent.succeeded") {
    const intent = event.data.object;
    const order = await repo().getOrderByIntent(intent.id);
    if (order && intent.amount_received >= order.totals.total - (order.giftCardApplied?.amount ?? 0)) {
      try { await markPaid(order.id, intent.payment_method_types?.[0]); } catch (e) { console.error("webhook markPaid", e); }
    }
  }
  return NextResponse.json({ received: true });
}
