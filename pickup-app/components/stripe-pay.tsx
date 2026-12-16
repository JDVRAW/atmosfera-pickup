"use client";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { useState } from "react";
import { Spinner } from "./ui";
import { useT } from "@/lib/client/app";

let stripePromise: Promise<Stripe | null> | null = null;

/** Stripe Payment Element: cards, Apple Pay and Google Pay, tokenised by Stripe. Card data never touches our server. */
export default function StripePay({ publishableKey, clientSecret, orderId, label, onPaid }: { publishableKey: string; clientSecret: string; orderId: string; label: string; onPaid: () => void }) {
  stripePromise ??= loadStripe(publishableKey);
  const dark = typeof document !== "undefined" && document.documentElement.dataset.theme === "dark";
  return (
    <Elements stripe={stripePromise} options={{ clientSecret, appearance: { theme: dark ? "night" : "stripe", variables: { colorPrimary: dark ? "#F3F2EC" : "#1F2321", borderRadius: "4px", fontFamily: "Inter, Helvetica Neue, sans-serif" } } }}>
      <Form orderId={orderId} label={label} onPaid={onPaid} />
    </Elements>
  );
}

function Form({ orderId, label, onPaid }: { orderId: string; label: string; onPaid: () => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form onSubmit={async (e) => {
      e.preventDefault();
      if (!stripe || !elements) return;
      setBusy(true); setError(null);
      const { error } = await stripe.confirmPayment({ elements, redirect: "if_required", confirmParams: { return_url: `${window.location.origin}/orders/${orderId}?verify=1` } });
      if (error) { setError(error.message ?? t("Payment failed.", "El pago falló.")); setBusy(false); return; }
      onPaid();
    }}>
      <PaymentElement options={{ layout: "tabs" }} />
      {error && <p role="alert" className="t-small mt-4 text-critical">{error}</p>}
      <button type="submit" className="btn btn-primary mt-6 w-full" disabled={!stripe || busy}>{busy ? <Spinner /> : label}</button>
    </form>
  );
}
