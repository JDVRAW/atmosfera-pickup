"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { QR } from "@/components/qr";
import { Empty, Spinner, TopBar, ease } from "@/components/ui";
import { api, haptic } from "@/lib/client/api";
import { useApp, useData, useT } from "@/lib/client/app";
import { reorder, useLiveOrder } from "@/lib/client/orders";
import { useStore } from "@/lib/client/store";
import { formatMoney } from "@/lib/pricing";
import type { OrderStatus } from "@/lib/types";

const STAGES: { id: OrderStatus; en: string; es: string }[] = [
  { id: "received", en: "Order received", es: "Pedido recibido" },
  { id: "preparing", en: "Preparing your order", es: "Preparando tu pedido" },
  { id: "ready", en: "Ready for pickup", es: "Listo para recoger" },
  { id: "completed", en: "Completed", es: "Completado" },
];

export default function Page() {
  return <Suspense><Tracking /></Suspense>;
}

function Tracking() {
  const { id } = useParams<{ id: string }>();
  const verify = useSearchParams().get("verify");
  const router = useRouter();
  const { stores } = useData();
  const { toast } = useApp();
  const { t, l, locale } = useT();
  const reduce = useReducedMotion();
  const { order, state } = useLiveOrder(id);
  const notify = useStore((s) => s.notifications.orderUpdates);
  const last = useRef<OrderStatus | null>(null);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");

  useEffect(() => { setPermission(typeof Notification === "undefined" ? "unsupported" : Notification.permission); }, []);

  // Returning from a redirect-based payment method: ask the server to confirm with Stripe.
  useEffect(() => {
    if (verify && order?.status === "pending_payment") api("/api/payments/stripe/verify", { method: "POST", body: { orderId: id } }).catch(() => {});
  }, [verify, order?.status, id]);

  // Tell the customer the moment staff mark the order ready.
  useEffect(() => {
    if (!order) return;
    if (last.current && last.current !== order.status) {
      haptic(order.status === "ready" ? 60 : 12);
      if (order.status === "ready" && notify && permission === "granted" && document.visibilityState !== "visible") {
        try { new Notification("ATMOSFÉRA", { body: t("Your coffee is ready.", "Tu café está listo."), icon: "/icons/icon-192.png", tag: order.id }); } catch { /* not allowed */ }
      }
    }
    last.current = order.status;
  }, [order, notify, permission, t]);

  if (state === "missing") return (<><TopBar back="/" /><Empty icon="receipt" title={t("We could not find that order.", "No encontramos ese pedido.")} action={<Link href="/" className="btn btn-secondary btn-sm">{t("Go home", "Ir al inicio")}</Link>} /></>);
  if (!order) return (<><TopBar back="/" /><div className="grid h-[60dvh] place-items-center"><Spinner size={22} /></div></>);

  const store = stores.find((s) => s.id === order.storeId);
  const index = STAGES.findIndex((s) => s.id === order.status);
  const stopped = order.status === "cancelled" || order.status === "refunded";
  const pending = order.status === "pending_payment";
  const pickupTime = new Date(order.pickupAt).toLocaleTimeString(locale === "es" ? "es-MX" : "en-US", { hour: "numeric", minute: "2-digit", timeZone: store?.timezone });
  const headline = stopped ? (order.status === "refunded" ? t("This order was refunded.", "Este pedido fue reembolsado.") : t("This order was cancelled.", "Este pedido fue cancelado."))
    : pending ? t("Waiting for payment.", "Esperando el pago.")
    : !order.hasPickup ? t("Thank you. Your order is confirmed.", "Gracias. Tu pedido está confirmado.")
    : order.status === "ready" ? t("Your coffee is ready.", "Tu café está listo.")
    : order.status === "completed" ? t("Enjoy.", "Disfruta.")
    : order.status === "preparing" ? t("We are making it now.", "Lo estamos preparando.")
    : t("We have your order.", "Tenemos tu pedido.");

  return (
    <div>
      <TopBar back="/" title={`${t("Order", "Pedido")} ${order.number}`} eyebrow />
      <div className="px-6 pt-4">
        <p className="t-label flex items-center gap-2 text-ink-3" aria-live="polite">
          {state === "live" && !stopped && order.status !== "completed" ? <><span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-positive opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-positive" /></span>{t("Live", "En vivo")}</> : state === "reconnecting" ? t("Reconnecting…", "Reconectando…") : t("Order", "Pedido")}
        </p>
        <AnimatePresence mode="wait">
          <motion.h1 key={headline} role="status" className="t-display mt-3" initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.36, ease }}>{headline}</motion.h1>
        </AnimatePresence>
        {order.hasPickup && !stopped && order.status !== "completed" && (
          <p className="mt-4 text-ink-2">{order.status === "ready" ? t(`Waiting for you at ${store?.name}.`, `Te espera en ${store?.name}.`) : t(`Estimated pickup ${pickupTime} at ${store?.name}.`, `Recogida estimada ${pickupTime} en ${store?.name}.`)}</p>
        )}
      </div>

      {order.hasPickup && !stopped && !pending && (
        <ol className="mt-10 px-6" aria-label={t("Order progress", "Progreso del pedido")}>
          {STAGES.map((s, i) => {
            const done = i < index, current = i === index;
            const at = order.history.find((h) => h.status === s.id)?.at;
            return (
              <li key={s.id} className="relative flex gap-5 pb-8 last:pb-0" aria-current={current ? "step" : undefined}>
                {i < STAGES.length - 1 && (
                  <span className="absolute left-[11px] top-6 h-full w-px bg-line-strong">
                    <motion.span className="block w-px bg-ink" initial={false} animate={{ height: done ? "100%" : "0%" }} transition={{ duration: 0.4, ease }} />
                  </span>
                )}
                <span className={`relative z-10 grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-colors duration-300 ${done || current ? "border-ink bg-ink text-bg" : "border-line-strong bg-bg"}`}>
                  {done ? <Icon name="check" size={13} /> : current && order.status !== "completed" ? <motion.span className="h-1.5 w-1.5 rounded-full bg-bg" animate={reduce ? {} : { opacity: [1, 0.3, 1] }} transition={{ duration: 1.6, repeat: Infinity }} /> : current ? <Icon name="check" size={13} /> : null}
                </span>
                <div className={`flex flex-1 items-baseline justify-between ${done || current ? "" : "text-ink-3"}`}>
                  <span><span className="t-label t-num mr-3 text-ink-3">0{i + 1}</span><span className="text-[16px]">{t(s.en, s.es)}</span></span>
                  {at && <time className="t-small t-num text-ink-3" dateTime={at}>{new Date(at).toLocaleTimeString(locale === "es" ? "es-MX" : "en-US", { hour: "numeric", minute: "2-digit" })}</time>}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {order.hasPickup && !stopped && !pending && order.status !== "completed" && (
        <section className="mx-6 mt-10 flex flex-col items-center rounded-[var(--radius-md)] bg-surface px-6 py-8 text-center" aria-labelledby="qr-title">
          <h2 id="qr-title" className="t-label text-ink-3">{t("Pickup code", "Código de recogida")}</h2>
          <div className="mt-5"><QR value={`ATMOSFERA:${order.number}:${order.pickupCode}`} label={t(`Pickup QR code for order ${order.number}`, `Código QR del pedido ${order.number}`)} /></div>
          <p className="t-num mt-5 text-[22px] tracking-[0.2em]">{order.pickupCode}</p>
          <p className="t-small mt-2 text-ink-3">{t(`Show this at the bar. Order for ${order.customer.name}.`, `Muéstralo en la barra. Pedido a nombre de ${order.customer.name}.`)}</p>
        </section>
      )}

      {order.hasPickup && !stopped && order.status !== "ready" && order.status !== "completed" && permission === "default" && notify && (
        <div className="mx-6 mt-4 flex items-center justify-between gap-4 border-y border-line py-3">
          <span className="flex items-center gap-3 text-[14px]"><Icon name="bell" size={18} className="text-ink-2" />{t("Notify me when it is ready", "Avísame cuando esté listo")}</span>
          <button type="button" className="t-label min-h-11 px-2 underline underline-offset-4" onClick={async () => setPermission(await Notification.requestPermission())}>{t("Turn on", "Activar")}</button>
        </div>
      )}

      <section className="mt-10 px-6" aria-labelledby="items-title">
        <h2 id="items-title" className="t-label mb-2 text-ink-3">{t("Your order", "Tu pedido")}</h2>
        <ul className="border-t border-line">
          {order.lines.map((x) => (
            <li key={x.lineId} className="flex justify-between gap-4 border-b border-line py-4">
              <div><p className="text-[15px]"><span className="t-num mr-2 text-ink-3">{x.quantity}×</span>{l(x.name)}</p><p className="t-small mt-1 text-ink-3">{x.detail.join(" · ")}</p>
                {x.fulfillment !== "pickup" && <p className="t-label mt-2 text-ink-3">{x.fulfillment === "ship" ? t("Ships in 3–5 days", "Envío en 3–5 días") : t("Sent by email", "Enviado por correo")}</p>}</div>
              <p className="t-num text-[15px]">{formatMoney(x.total, locale)}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-4 grid gap-2 text-[14px] text-ink-2">
          {order.totals.discount + order.totals.rewards > 0 && <div className="flex justify-between"><dt>{t("Savings", "Ahorro")}</dt><dd className="t-num">{formatMoney(-(order.totals.discount + order.totals.rewards), locale)}</dd></div>}
          {order.totals.shipping > 0 && <div className="flex justify-between"><dt>{t("Shipping", "Envío")}</dt><dd className="t-num">{formatMoney(order.totals.shipping, locale)}</dd></div>}
          <div className="flex justify-between"><dt>{t("Tax", "Impuestos")}</dt><dd className="t-num">{formatMoney(order.totals.tax, locale)}</dd></div>
          {order.totals.tip > 0 && <div className="flex justify-between"><dt>{t("Tip", "Propina")}</dt><dd className="t-num">{formatMoney(order.totals.tip, locale)}</dd></div>}
          <div className="flex justify-between text-[16px] text-ink"><dt>{t("Total", "Total")}</dt><dd className="t-num">{formatMoney(order.totals.total, locale)}</dd></div>
        </dl>
        {order.pointsEarned > 0 && !stopped && <p className="t-small mt-4 text-ink-3">{t(`${order.pointsEarned} points earned with this order.`, `${order.pointsEarned} puntos ganados con este pedido.`)}</p>}
      </section>

      {store && order.hasPickup && (
        <a href={`https://www.google.com/maps/search/?api=1&query=${store.lat},${store.lng}`} target="_blank" rel="noreferrer" className="mx-6 mt-8 flex min-h-[68px] items-center gap-4 border-y border-line">
          <Icon name="pin" size={18} className="text-ink-2" />
          <span className="flex-1"><span className="block text-[15px]">{store.name}</span><span className="t-small block text-ink-3">{store.address}</span></span>
          <Icon name="external" size={16} className="text-ink-3" />
        </a>
      )}

      <div className="mt-8 flex gap-3 px-6">
        {order.lines.some((x) => x.kind !== "giftcard") && <button type="button" className="btn btn-secondary flex-1" onClick={() => { reorder(order); toast(t("Added to your bag", "Agregado a tu bolsa")); router.push("/bag"); }}>{t("Order again", "Pedir de nuevo")}</button>}
        <Link href="/profile?view=support" className="btn btn-secondary flex-1">{t("Help", "Ayuda")}</Link>
      </div>
    </div>
  );
}
