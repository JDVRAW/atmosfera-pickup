"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ProductArt } from "@/components/art";
import { Icon, type IconName } from "@/components/icons";
import { Empty, ErrorState, Field, Sheet, Spinner, Stepper, TopBar } from "@/components/ui";
import { api, ApiError, haptic } from "@/lib/client/api";
import { useApp, useData, useSelectedStore, useT } from "@/lib/client/app";
import { useQuote } from "@/lib/client/quote";
import { useStore } from "@/lib/client/store";
import { formatTime } from "@/lib/pickup";
import { formatMoney } from "@/lib/pricing";
import type { CartLine, PricedLine, ShippingAddress } from "@/lib/types";

const StripePay = dynamic(() => import("@/components/stripe-pay"), { ssr: false, loading: () => <div className="grid h-40 place-items-center"><Spinner /></div> });

type Method = "apple_pay" | "google_pay" | "card";
const METHODS: { id: Method; icon: IconName; label: string }[] = [
  { id: "apple_pay", icon: "card", label: "Apple Pay" },
  { id: "google_pay", icon: "card", label: "Google Pay" },
  { id: "card", icon: "card", label: "Card" },
];

type CheckoutResult = { orderId: string; paid: true } | { orderId: string; paid: false; provider: "sandbox"; due: number } | { orderId: string; paid: false; provider: "stripe"; clientSecret: string; due: number };

export default function BagPage() {
  const router = useRouter();
  const { catalog, user, rewards, settings, integrations } = useData();
  const store = useSelectedStore();
  const { toast, refresh } = useApp();
  const { t, l, locale } = useT();
  const lines = useStore((s) => s.lines);
  const pickup = useStore((s) => s.pickup);
  const guest = useStore((s) => s.guest);
  const addresses = useStore((s) => s.addresses);
  const tipPercent = useStore((s) => s.tipPercent);
  const method = useStore((s) => s.preferredPayment);
  const { updateLine, removeLine, set, clearBag, addOrder } = useStore.getState();

  const [promoInput, setPromoInput] = useState("");
  const [promoCode, setPromoCode] = useState<string | undefined>();
  const [rewardId, setRewardId] = useState<string | undefined>();
  const [giftInput, setGiftInput] = useState("");
  const [giftCardCode, setGiftCardCode] = useState<string | undefined>();
  const [address, setAddress] = useState<ShippingAddress>(() => addresses[0] ?? { name: "", line1: "", line2: "", city: "", region: "", postal: "", country: "MX" });
  const [contact, setContact] = useState({ name: user?.name ?? guest.name, email: user?.email ?? guest.email, phone: guest.phone });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Exclude<CheckoutResult, { paid: true }> | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const extras = useMemo(() => ({ promoCode, rewardId, tipPercent, giftCardCode }), [promoCode, rewardId, tipPercent, giftCardCode]);
  const { quote, error, loading, reload } = useQuote(extras);

  useEffect(() => { if (user) setContact((c) => ({ ...c, name: c.name || user.name, email: user.email })); }, [user]);

  const product = (id?: string) => [...catalog.coffee, ...catalog.merch].find((p) => p.id === id);
  const priced = (id: string) => quote?.lines.find((x) => x.lineId === id);
  const issue = (id: string) => quote?.issues.find((x) => x.lineId === id);

  if (lines.length === 0) {
    return (
      <div className="min-h-dvh">
        <TopBar back title={t("Bag", "Bolsa")} />
        <Empty icon="bag" title={t("Your bag is empty.", "Tu bolsa está vacía.")} body={t("Start with a coffee, or something from the collection.", "Empieza con un café, o algo de la colección.")}
          action={<div className="flex gap-3"><Link href="/order" className="btn btn-primary btn-sm">{t("Order coffee", "Pedir café")}</Link><Link href="/shop" className="btn btn-secondary btn-sm">{t("Shop", "Tienda")}</Link></div>} />
      </div>
    );
  }

  const pickupLines = lines.filter((x) => x.kind === "coffee" || (x.kind === "merch" && x.fulfillment === "pickup"));
  const shipLines = lines.filter((x) => x.kind === "merch" && x.fulfillment === "ship");
  const giftLines = lines.filter((x) => x.kind === "giftcard");
  const hasCoffee = lines.some((x) => x.kind === "coffee");
  const slot = quote?.pickupAt ? quote.slots.find((s) => s.at === quote.pickupAt) : undefined;
  const eta = quote?.pickupAt ? Math.max(1, Math.round((new Date(quote.pickupAt).getTime() - Date.now()) / 60000)) : null;
  const slotLabel = slot ? `${slot.dayOffset > 0 ? t("tomorrow ", "mañana ") : ""}${formatTime(slot.label, locale)}` : "";
  const due = quote?.due ?? 0;
  // Nothing left to charge (a gift card or reward covers it): skip the payment sheet.
  const nothingDue = !!quote && due === 0 && quote.lines.length > 0 && quote.issues.length === 0;
  const coveredByGift = nothingDue && !!quote?.giftCard;

  const applyPromo = () => { const code = promoInput.trim().toUpperCase(); if (code) { setPromoCode(code); haptic(5); } };

  const finish = async (orderId: string) => {
    addOrder(orderId);
    clearBag();
    set({ guest: { name: contact.name, email: contact.email, phone: contact.phone }, pickup: { asap: true } });
    if (quote?.needsShipping && address.line1 && !addresses.some((a) => a.line1 === address.line1 && a.postal === address.postal)) {
      set({ addresses: [{ ...address, id: `${Date.now()}` }, ...addresses].slice(0, 5) });
    }
    haptic(20);
    refresh();
    router.replace(`/orders/${orderId}`);
  };

  const pay = async () => {
    if (!quote) return;
    const e: Record<string, string> = {};
    if (contact.name.trim().length < 2) e.name = t("Enter your name.", "Escribe tu nombre.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email.trim())) e.email = t("Enter a valid email.", "Escribe un correo válido.");
    if (quote.needsShipping) {
      if (!address.line1.trim()) e.line1 = t("Enter your street address.", "Escribe tu dirección.");
      if (!address.city.trim()) e.city = t("Enter your city.", "Escribe tu ciudad.");
      if (!address.postal.trim()) e.postal = t("Enter your postal code.", "Escribe tu código postal.");
    }
    setErrors(e);
    setFormError(null);
    if (Object.keys(e).length) {
      haptic(20);
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setBusy(true);
    try {
      const res = await api<CheckoutResult>("/api/checkout", {
        method: "POST",
        body: {
          lines, storeId: store.id, pickup, locale, ...extras,
          customer: contact, shipping: quote.needsShipping ? { ...address, name: address.name || contact.name } : undefined,
          paymentMethod: coveredByGift ? "gift_card" : method, expectedTotal: quote.totals.total,
        },
      });
      if (res.paid) await finish(res.orderId); else setPending(res);
    } catch (err) {
      const code = err instanceof ApiError ? err.code : undefined;
      if (code === "total_changed" || code === "issues" || code === "discount") { setFormError(t("Something in your bag changed. Please review and try again.", "Algo en tu bolsa cambió. Revisa e inténtalo de nuevo.")); reload(); refresh(); }
      else if (code === "slot_taken" || code === "no_slots") { set({ pickup: { asap: true } }); setFormError(t("That pickup time was just taken. We picked the next one for you.", "Ese horario se acaba de ocupar. Elegimos el siguiente.")); reload(); }
      else if (code === "store_closed") setFormError(t("This store is not accepting orders right now. Choose another store.", "Esta tienda no acepta pedidos por ahora. Elige otra."));
      else setFormError(err instanceof Error ? err.message : "Error");
      haptic(20);
    } finally { setBusy(false); }
  };

  const LineRow = ({ line }: { line: CartLine }) => {
    const p = product("productId" in line ? line.productId : undefined);
    const q = priced(line.lineId);
    const bad = issue(line.lineId);
    const name = line.kind === "giftcard" ? t("Digital gift card", "Tarjeta de regalo digital") : p ? l(p.name) : t("Unavailable item", "Artículo no disponible");
    const art = p ? (p.kind === "coffee" ? p.art : p.gallery[0]) : null;
    const variant = line.kind === "merch" && p?.kind === "merch" ? p.variants.find((v) => v.sku === line.sku) : null;
    return (
      <li className="flex gap-4 py-5">
        <div className="h-24 w-20 shrink-0 overflow-hidden rounded-[var(--radius-sm)] bg-sunken">
          {art ? <ProductArt art={art} /> : <div className="grid h-full place-items-center text-ink-3"><Icon name="gift" /></div>}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-[15px] leading-snug">{name}</h3>
            <p className="t-num shrink-0 text-[15px]">{q ? formatMoney(q.total, locale) : line.kind === "giftcard" ? formatMoney(line.amount, locale) : "—"}</p>
          </div>
          <p className="t-small mt-1 text-ink-3">{(q?.detail ?? detailFallback(line, q)).join(" · ")}</p>
          {line.kind === "coffee" && line.instructions && <p className="t-small mt-1 italic text-ink-3">“{line.instructions}”</p>}
          {bad && <p role="alert" className="t-small mt-2 text-critical">{issueText(bad.code, t)}</p>}
          <div className="mt-3 flex items-center justify-between">
            {line.kind !== "giftcard" ? <Stepper value={line.quantity} max={variant ? Math.max(1, Math.min(20, variant.stock)) : 20} onChange={(n) => updateLine(line.lineId, { quantity: n })} label={t(`Quantity of ${name}`, `Cantidad de ${name}`)} /> : <span />}
            <div className="flex items-center">
              {line.kind === "coffee" && p && <Link href={`/order/${p.slug}?line=${line.lineId}`} className="t-label grid min-h-11 place-items-center px-3 text-ink-2">{t("Edit", "Editar")}</Link>}
              {line.kind === "merch" && <button type="button" className="t-label min-h-11 px-3 text-ink-2" onClick={() => updateLine(line.lineId, { fulfillment: line.fulfillment === "ship" ? "pickup" : "ship" })}>{line.fulfillment === "ship" ? t("Pick up instead", "Mejor recoger") : t("Ship instead", "Mejor enviar")}</button>}
              <button type="button" aria-label={t(`Remove ${name}`, `Quitar ${name}`)} className="grid h-11 w-11 place-items-center text-ink-3" onClick={() => { haptic(); removeLine(line.lineId); }}><Icon name="trash" size={18} /></button>
            </div>
          </div>
        </div>
      </li>
    );
  };

  const fieldProps = (key: "name" | "email" | "phone") => ({ value: contact[key], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setContact({ ...contact, [key]: e.target.value }), "aria-invalid": !!errors[key] });
  const addrProps = (key: keyof ShippingAddress) => ({ value: address[key] ?? "", onChange: (e: React.ChangeEvent<HTMLInputElement>) => setAddress({ ...address, [key]: e.target.value }), "aria-invalid": !!errors[key] });
  const payLabel = nothingDue ? t("Place order", "Confirmar pedido") : `${t("Pay", "Pagar")} ${formatMoney(due, locale)}`;

  return (
    <div className="pb-[calc(env(safe-area-inset-bottom,0px)+120px)]">
      <TopBar back title={t("Bag", "Bolsa")} />
      {error && !quote ? <ErrorState message={error} onRetry={reload} /> : (
        <>
          {quote && quote.issues.length > 0 && (
            <div role="alert" className="mx-6 mb-2 rounded-[var(--radius-sm)] bg-surface p-4">
              <p className="text-[14px]">{t("Some items changed since you added them.", "Algunos artículos cambiaron desde que los agregaste.")}</p>
              <button type="button" className="t-label mt-2 min-h-11 underline underline-offset-4" onClick={() => quote.issues.forEach((i) => removeLine(i.lineId))}>{t("Remove unavailable items", "Quitar artículos no disponibles")}</button>
            </div>
          )}

          {pickupLines.length > 0 && (
            <section className="px-6" aria-labelledby="sec-pickup">
              <div className="flex items-center gap-3 pt-2"><Icon name="store" size={18} className="text-ink-2" /><h2 id="sec-pickup" className="t-label">{t("Store pickup", "Recoger en tienda")}</h2></div>
              <ul className="divide-y divide-line">{pickupLines.map((x) => <LineRow key={x.lineId} line={x} />)}</ul>
              <Link href="/pickup" className="hairline flex min-h-[68px] items-center gap-4 border-b border-line">
                <Icon name="pin" size={18} className="text-ink-2" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px]">{store.name}</span>
                  <span className="t-small t-num block text-ink-3" aria-live="polite">
                    {!quote ? "…" : !quote.pickupAt ? t("No pickup times available", "Sin horarios disponibles")
                      : pickup.asap && eta! <= 90 ? t(`Ready in about ${eta} min · ${slotLabel}`, `Listo en unos ${eta} min · ${slotLabel}`)
                      : pickup.asap ? t(`Next pickup ${slotLabel}`, `Próxima recogida ${slotLabel}`)
                      : t(`Scheduled for ${slotLabel}`, `Programado para ${slotLabel}`)}
                  </span>
                </span>
                <span className="t-label text-ink-2">{t("Change", "Cambiar")}</span>
              </Link>
            </section>
          )}

          {shipLines.length > 0 && (
            <section className="mt-8 px-6" aria-labelledby="sec-ship">
              <div className="flex items-center gap-3"><Icon name="truck" size={18} className="text-ink-2" /><h2 id="sec-ship" className="t-label">{t("Shipping", "Envío")}</h2></div>
              <ul className="divide-y divide-line">{shipLines.map((x) => <LineRow key={x.lineId} line={x} />)}</ul>
              <div className="grid gap-4 border-t border-line pt-5">
                <Field label={t("Street address", "Dirección")} error={errors.line1}><input className="field" autoComplete="shipping address-line1" {...addrProps("line1")} /></Field>
                <Field label={t("Apartment, suite (optional)", "Interior (opcional)")}><input className="field" autoComplete="shipping address-line2" {...addrProps("line2")} /></Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t("City", "Ciudad")} error={errors.city}><input className="field" autoComplete="shipping address-level2" {...addrProps("city")} /></Field>
                  <Field label={t("State", "Estado")}><input className="field" autoComplete="shipping address-level1" {...addrProps("region")} /></Field>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t("Postal code", "Código postal")} error={errors.postal}><input className="field" autoComplete="shipping postal-code" inputMode="numeric" {...addrProps("postal")} /></Field>
                  <Field label={t("Country", "País")}><input className="field" autoComplete="shipping country" {...addrProps("country")} /></Field>
                </div>
              </div>
            </section>
          )}

          {giftLines.length > 0 && (
            <section className="mt-8 px-6" aria-labelledby="sec-gift">
              <div className="flex items-center gap-3"><Icon name="gift" size={18} className="text-ink-2" /><h2 id="sec-gift" className="t-label">{t("Delivered by email", "Entrega por correo")}</h2></div>
              <ul className="divide-y divide-line">{giftLines.map((x) => <LineRow key={x.lineId} line={x} />)}</ul>
            </section>
          )}

          {/* Discounts */}
          <section className="mt-8 px-6" aria-label={t("Discounts", "Descuentos")}>
            {quote?.promo ? (
              <div className="flex min-h-[60px] items-center justify-between border-y border-line">
                <span className="flex items-center gap-3"><Icon name="tag" size={18} className="text-ink-2" /><span><span className="block text-[15px]">{quote.promo.code}</span><span className="t-small block text-ink-3">{l(quote.promo.description)}</span></span></span>
                <button type="button" className="t-label min-h-11 px-2 text-ink-2" onClick={() => { setPromoCode(undefined); setPromoInput(""); }}>{t("Remove", "Quitar")}</button>
              </div>
            ) : (
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); applyPromo(); }}>
                <label className="flex-1"><span className="sr-only">{t("Discount code", "Código de descuento")}</span>
                  <input className="field uppercase placeholder:normal-case" value={promoInput} onChange={(e) => { setPromoInput(e.target.value); if (promoCode) setPromoCode(undefined); }} placeholder={t("Discount code", "Código de descuento")} autoCapitalize="characters" autoComplete="off" aria-invalid={!!quote?.promoError && !!promoCode} />
                </label>
                <button type="submit" className="btn btn-secondary" disabled={!promoInput.trim()}>{t("Apply", "Aplicar")}</button>
              </form>
            )}
            {promoCode && quote?.promoError && <p role="alert" className="t-small mt-2 text-critical">{quote.promoError === "minimum" ? t("This code does not apply to your bag yet.", "Este código aún no aplica a tu bolsa.") : t("We do not recognise that code.", "No reconocemos ese código.")}</p>}

            {user && hasCoffee && rewards.length > 0 && (
              <div className="mt-6">
                <p className="t-label mb-1 text-ink-3">{t("Rewards", "Recompensas")} · <span className="t-num">{user.points.toLocaleString()}</span> {t("points", "puntos")}</p>
                <div role="radiogroup" aria-label={t("Redeem a reward", "Canjear recompensa")}>
                  {rewards.map((r) => {
                    const can = user.points >= r.points;
                    const on = rewardId === r.id;
                    return (
                      <button key={r.id} type="button" role="radio" aria-checked={on} disabled={!can} onClick={() => { haptic(5); setRewardId(on ? undefined : r.id); }} className="hairline flex min-h-[60px] w-full items-center gap-4 text-left last:border-b last:border-line disabled:opacity-40">
                        <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border ${on ? "border-inverse bg-inverse text-on-inverse" : "border-line-strong"}`}>{on && <Icon name="check" size={14} />}</span>
                        <span className="flex-1"><span className="block text-[15px]">{l(r.name)}</span><span className="t-small t-num block text-ink-3">{r.points.toLocaleString()} {t("points", "puntos")}</span></span>
                        <span className="t-small t-num text-ink-2">−{formatMoney(r.value, locale)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {hasCoffee && (
            <section className="mt-8 px-6" aria-labelledby="sec-tip">
              <h2 id="sec-tip" className="t-label mb-3 text-ink-3">{t("Tip for the bar (optional)", "Propina para la barra (opcional)")}</h2>
              <div role="radiogroup" aria-labelledby="sec-tip" className="grid grid-cols-4 gap-2">
                {settings.tipPresets.map((p) => (
                  <button key={p} type="button" role="radio" aria-checked={tipPercent === p} onClick={() => { haptic(5); set({ tipPercent: p }); }}
                    className={`t-num min-h-[52px] rounded-[var(--radius-sm)] border text-[14px] transition-colors duration-200 ${tipPercent === p ? "border-inverse bg-inverse text-on-inverse" : "border-line"}`}>{p === 0 ? t("None", "Sin") : `${p}%`}</button>
                ))}
              </div>
            </section>
          )}

          {/* Contact */}
          <section className="mt-10 px-6" aria-labelledby="sec-contact">
            <div className="mb-4 flex items-end justify-between">
              <h2 id="sec-contact" className="t-heading">{t("Your details", "Tus datos")}</h2>
              {!user && <Link href="/signin?next=/bag" className="t-label -my-3 grid min-h-11 place-items-center text-ink-2 underline underline-offset-4">{t("Sign in", "Iniciar sesión")}</Link>}
            </div>
            {!user && <p className="t-small mb-4 text-ink-3">{t("No account needed. We only use this to confirm your order.", "No necesitas cuenta. Solo lo usamos para confirmar tu pedido.")}</p>}
            <div className="grid gap-4">
              <Field label={t("Name", "Nombre")} error={errors.name}><input className="field" autoComplete="name" {...fieldProps("name")} /></Field>
              <Field label={t("Email", "Correo")} error={errors.email}><input className="field" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" readOnly={!!user} {...fieldProps("email")} /></Field>
              <Field label={t("Phone (optional)", "Teléfono (opcional)")}><input className="field" type="tel" inputMode="tel" autoComplete="tel" {...fieldProps("phone")} /></Field>
            </div>
          </section>

          {/* Payment */}
          <section className="mt-10 px-6" aria-labelledby="sec-pay">
            <h2 id="sec-pay" className="t-heading mb-4">{t("Payment", "Pago")}</h2>
            <div role="radiogroup" aria-labelledby="sec-pay" className={nothingDue ? "pointer-events-none opacity-40" : ""} aria-disabled={nothingDue || undefined}>
              {METHODS.map((m) => (
                <button key={m.id} type="button" role="radio" aria-checked={method === m.id} onClick={() => { haptic(5); set({ preferredPayment: m.id }); }} className="hairline flex min-h-[60px] w-full items-center gap-4 text-left last:border-b last:border-line">
                  <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border ${method === m.id ? "border-inverse bg-inverse text-on-inverse" : "border-line-strong"}`}>{method === m.id && <Icon name="check" size={14} />}</span>
                  <span className="flex-1 text-[15px]">{m.id === "card" ? t("Credit or debit card", "Tarjeta de crédito o débito") : m.label}</span>
                  <Icon name={m.icon} size={18} className="text-ink-3" />
                </button>
              ))}
            </div>

            {quote?.giftCard ? (
              <div className="mt-4 flex min-h-[60px] items-center justify-between border-y border-line">
                <span className="flex items-center gap-3"><Icon name="gift" size={18} className="text-ink-2" /><span><span className="t-num block text-[15px]">{quote.giftCard.code}</span><span className="t-small t-num block text-ink-3">{t("Balance", "Saldo")} {formatMoney(quote.giftCard.balance, locale)}</span></span></span>
                <button type="button" className="t-label min-h-11 px-2 text-ink-2" onClick={() => { setGiftCardCode(undefined); setGiftInput(""); }}>{t("Remove", "Quitar")}</button>
              </div>
            ) : (
              <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (giftInput.trim()) setGiftCardCode(giftInput.trim().toUpperCase()); }}>
                <label className="flex-1"><span className="sr-only">{t("Gift card code", "Código de tarjeta de regalo")}</span>
                  <input className="field uppercase placeholder:normal-case" value={giftInput} onChange={(e) => { setGiftInput(e.target.value); if (giftCardCode) setGiftCardCode(undefined); }} placeholder={t("Gift card code", "Código de tarjeta de regalo")} autoComplete="off" />
                </label>
                <button type="submit" className="btn btn-secondary" disabled={!giftInput.trim()}>{t("Apply", "Aplicar")}</button>
              </form>
            )}
            {giftCardCode && quote && !quote.giftCard && !loading && <p role="alert" className="t-small mt-2 text-critical">{t("That gift card has no balance or does not exist.", "Esa tarjeta no existe o no tiene saldo.")}</p>}
            {integrations.payments === "sandbox" && <p className="t-small mt-4 text-ink-3">{t("Sandbox mode: no real charge is made and no card details are collected.", "Modo de prueba: no se hace ningún cargo ni se piden datos de tarjeta.")}</p>}
          </section>

          {/* Summary */}
          <section className="mt-10 px-6" aria-labelledby="sec-sum">
            <h2 id="sec-sum" className="sr-only">{t("Order summary", "Resumen del pedido")}</h2>
            {quote && (
              <dl className={`grid gap-2.5 border-t border-line pt-5 text-[15px] transition-opacity duration-200 ${loading ? "opacity-50" : ""}`}>
                <SumRow k={t("Subtotal", "Subtotal")} v={formatMoney(quote.totals.subtotal, locale)} />
                {quote.totals.discount > 0 && <SumRow k={t("Discount", "Descuento")} v={formatMoney(-quote.totals.discount, locale)} />}
                {quote.totals.rewards > 0 && <SumRow k={t("Reward", "Recompensa")} v={formatMoney(-quote.totals.rewards, locale)} />}
                {quote.needsShipping && <SumRow k={t("Shipping", "Envío")} v={quote.totals.shipping === 0 ? t("Free", "Gratis") : formatMoney(quote.totals.shipping, locale)} />}
                {quote.totals.serviceFee > 0 && <SumRow k={t("Service fee", "Cargo por servicio")} v={formatMoney(quote.totals.serviceFee, locale)} />}
                <SumRow k={t(`Tax (${(settings.taxRate * 100).toFixed(2).replace(/\.?0+$/, "")}%)`, `Impuestos (${(settings.taxRate * 100).toFixed(2).replace(/\.?0+$/, "")}%)`)} v={formatMoney(quote.totals.tax, locale)} />
                {quote.totals.tip > 0 && <SumRow k={t("Tip", "Propina")} v={formatMoney(quote.totals.tip, locale)} />}
                <div className="mt-2 flex items-baseline justify-between border-t border-line pt-4"><dt className="t-subhead">{t("Total", "Total")}</dt><dd className="t-num text-[20px]">{formatMoney(quote.totals.total, locale)}</dd></div>
                {quote.giftCard && quote.giftCard.applied > 0 && <><SumRow k={t("Gift card", "Tarjeta de regalo")} v={formatMoney(-quote.giftCard.applied, locale)} /><SumRow k={t("Due now", "A pagar")} v={formatMoney(due, locale)} /></>}
                {user && quote.points > 0 && <p className="t-small mt-2 text-ink-3">{t(`You will earn ${quote.points} points.`, `Ganarás ${quote.points} puntos.`)}</p>}
              </dl>
            )}
          </section>

          <div className="safe-b fixed inset-x-0 bottom-0 z-40 mx-auto max-w-[520px] border-t border-line bg-bg px-6 pt-4">
            {formError && <p role="alert" className="t-small mb-3 text-critical">{formError}</p>}
            <button type="button" className="btn btn-primary mb-4 w-full" disabled={!quote || busy || loading || quote.issues.length > 0 || (quote.hasPickup && !quote.pickupAt)} onClick={pay}>
              {busy ? <Spinner /> : payLabel}
            </button>
          </div>

          <Sheet open={!!pending} onClose={() => setPending(null)} title={t("Confirm payment", "Confirmar pago")}>
            {pending?.provider === "sandbox" && <SandboxPay orderId={pending.orderId} method={method} amount={pending.due} onPaid={() => finish(pending.orderId)} />}
            {pending?.provider === "stripe" && integrations.stripePublishableKey && (
              <StripePay publishableKey={integrations.stripePublishableKey} clientSecret={pending.clientSecret} orderId={pending.orderId} label={`${t("Pay", "Pagar")} ${formatMoney(pending.due, locale)}`}
                onPaid={async () => { try { await api("/api/payments/stripe/verify", { method: "POST", body: { orderId: pending.orderId } }); } catch { /* the tracking page re-verifies */ } await finish(pending.orderId); }} />
            )}
          </Sheet>
        </>
      )}
    </div>
  );
}

function SumRow({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between text-ink-2"><dt>{k}</dt><dd className="t-num text-ink">{v}</dd></div>;
}

function detailFallback(line: CartLine, _q?: PricedLine) {
  return line.kind === "giftcard" ? [line.recipientName, line.recipientEmail] : [];
}

function issueText(code: string, t: (en: string, es: string) => string) {
  if (code === "out_of_stock") return t("Not enough stock for this quantity.", "No hay suficiente inventario para esta cantidad.");
  if (code === "members_only") return t("Reserved for Inner Circle and Black members.", "Reservado para miembros Inner Circle y Black.");
  return t("No longer available.", "Ya no está disponible.");
}

/** Sandbox payment sheet — stands in for Apple Pay / Google Pay / card until Stripe keys are added. */
function SandboxPay({ orderId, method, amount, onPaid }: { orderId: string; method: Method; amount: number; onPaid: () => void }) {
  const { t, locale } = useT();
  const [outcome, setOutcome] = useState<"approve" | "decline">("approve");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const label = method === "apple_pay" ? "Apple Pay" : method === "google_pay" ? "Google Pay" : t("Card", "Tarjeta");
  const confirm = async () => {
    setBusy(true); setError(null);
    try { await api("/api/payments/sandbox", { method: "POST", body: { orderId, method, outcome } }); onPaid(); }
    catch (e) { setError(e instanceof Error ? e.message : "Error"); haptic(20); setBusy(false); }
  };
  return (
    <div>
      <div className="flex items-baseline justify-between border-y border-line py-4"><span className="text-ink-2">{label}</span><span className="t-num text-[20px]">{formatMoney(amount, locale)}</span></div>
      <p className="t-label mb-2 mt-6 text-ink-3">{t("Sandbox test outcome", "Resultado de prueba")}</p>
      <div role="radiogroup" className="grid grid-cols-2 gap-2">
        {(["approve", "decline"] as const).map((o) => (
          <button key={o} type="button" role="radio" aria-checked={outcome === o} onClick={() => setOutcome(o)} className={`min-h-[52px] rounded-[var(--radius-sm)] border text-[14px] ${outcome === o ? "border-inverse bg-inverse text-on-inverse" : "border-line"}`}>
            {o === "approve" ? t("Approve", "Aprobar") : t("Decline", "Rechazar")}
          </button>
        ))}
      </div>
      <p className="t-small mt-3 text-ink-3">{t("This simulator replaces the payment sheet until Stripe is connected. Nothing is charged.", "Este simulador reemplaza la hoja de pago hasta conectar Stripe. No se cobra nada.")}</p>
      {error && <p role="alert" className="t-small mt-4 text-critical">{error}</p>}
      <button type="button" className="btn btn-primary mt-6 w-full" disabled={busy} onClick={confirm}>{busy ? <Spinner /> : `${t("Pay", "Pagar")} ${formatMoney(amount, locale)}`}</button>
    </div>
  );
}
