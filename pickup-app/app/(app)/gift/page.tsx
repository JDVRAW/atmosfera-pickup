"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/logo";
import { Field, TopBar } from "@/components/ui";
import { haptic } from "@/lib/client/api";
import { useApp, useData, useT } from "@/lib/client/app";
import { uid, useStore } from "@/lib/client/store";
import { formatMoney } from "@/lib/pricing";

export default function GiftPage() {
  const { settings } = useData();
  const { t, locale } = useT();
  const { toast } = useApp();
  const router = useRouter();
  const addLine = useStore((s) => s.addLine);
  const [amount, setAmount] = useState(settings.giftCardAmounts[0]);
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const bind = (k: keyof typeof form) => ({ value: form[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value }) });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (form.name.trim().length < 2) er.name = t("Who is it for?", "¿Para quién es?");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) er.email = t("Enter a valid email.", "Escribe un correo válido.");
    setErrors(er);
    if (Object.keys(er).length) { haptic(20); return; }
    addLine({ lineId: uid(), kind: "giftcard", amount, recipientName: form.name.trim(), recipientEmail: form.email.trim(), message: form.message.trim() || undefined, quantity: 1 });
    toast(t("Gift card added to your bag", "Tarjeta agregada a tu bolsa"));
    router.push("/bag");
  };

  return (
    <div>
      <TopBar back title={t("Gifting", "Regalos")} eyebrow />
      <div className="px-6">
        <div className="flex aspect-[1.586] flex-col justify-between rounded-[var(--radius-lg)] bg-sunken p-6">
          <Logo size={44} />
          <div className="flex items-end justify-between"><p className="t-label text-ink-2">{t("Gift card", "Tarjeta de regalo")}</p><p className="t-title t-num">{formatMoney(amount, locale).replace(/\.00$/, "")}</p></div>
        </div>
        <h1 className="t-title mt-8">{t("Send a coffee.", "Regala un café.")}</h1>
        <p className="mt-3 text-ink-2">{t("A digital card, delivered by email, redeemable for coffee and anything in the shop.", "Una tarjeta digital, entregada por correo, válida para café y todo lo de la tienda.")}</p>

        <form onSubmit={submit} className="mt-8 grid gap-4" noValidate>
          <fieldset>
            <legend className="t-label mb-3 text-ink-3">{t("Amount", "Monto")}</legend>
            <div role="radiogroup" className="grid grid-cols-3 gap-2">
              {settings.giftCardAmounts.map((a) => (
                <button key={a} type="button" role="radio" aria-checked={amount === a} onClick={() => { haptic(5); setAmount(a); }} className={`t-num min-h-[56px] rounded-[var(--radius-sm)] border text-[15px] transition-colors duration-200 ${amount === a ? "border-inverse bg-inverse text-on-inverse" : "border-line"}`}>{formatMoney(a, locale).replace(/\.00$/, "")}</button>
              ))}
            </div>
          </fieldset>
          <Field label={t("Recipient name", "Nombre de quien recibe")} error={errors.name}><input className="field" aria-invalid={!!errors.name} autoComplete="off" {...bind("name")} /></Field>
          <Field label={t("Recipient email", "Correo de quien recibe")} error={errors.email}><input className="field" type="email" inputMode="email" autoCapitalize="none" aria-invalid={!!errors.email} autoComplete="off" {...bind("email")} /></Field>
          <Field label={t("Message (optional)", "Mensaje (opcional)")}><textarea className="field" maxLength={200} {...bind("message")} /></Field>
          <button type="submit" className="btn btn-primary mt-2">{t("Add to bag", "Agregar a la bolsa")} — {formatMoney(amount, locale)}</button>
        </form>
      </div>
    </div>
  );
}
