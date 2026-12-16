"use client";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { ProductArt } from "@/components/art";
import { Icon } from "@/components/icons";
import { Empty, FavButton, ImageReveal, Stepper, Switch, TopBar, spring } from "@/components/ui";
import { haptic } from "@/lib/client/api";
import { useApp, useData, useT } from "@/lib/client/app";
import { uid, useStore } from "@/lib/client/store";
import { coffeeUnitPrice, defaultSelections, describeSelections, formatMoney, optionsFor, sanitizeSelections, visibleGroups } from "@/lib/pricing";
import type { CoffeeLine, ModifierGroupId } from "@/lib/types";

export default function Page() {
  return <Suspense><DrinkDetail /></Suspense>;
}

function DrinkDetail() {
  const { slug } = useParams<{ slug: string }>();
  const lineId = useSearchParams().get("line");
  const router = useRouter();
  const { catalog } = useData();
  const { toast } = useApp();
  const { t, l, locale } = useT();
  const product = catalog.coffee.find((p) => p.slug === slug);
  const existing = useStore((s) => s.lines.find((x) => x.lineId === lineId && x.kind === "coffee")) as CoffeeLine | undefined;
  const ritual = useStore((s) => s.ritual);
  const { addLine, updateLine, setRitual, saveRecipe } = useStore.getState();

  const [selections, setSelections] = useState<CoffeeLine["selections"]>(() =>
    product ? (existing ? sanitizeSelections(product, catalog.modifiers, existing.selections) : ritual?.productId === product.id ? sanitizeSelections(product, catalog.modifiers, ritual.selections) : defaultSelections(product)) : {});
  const [quantity, setQuantity] = useState(existing?.quantity ?? 1);
  const [instructions, setInstructions] = useState(existing?.instructions ?? "");
  const [asRitual, setAsRitual] = useState(false);
  const [asRecipe, setAsRecipe] = useState(false);

  const unit = useMemo(() => (product ? coffeeUnitPrice(product, catalog.modifiers, selections) : 0), [product, catalog.modifiers, selections]);

  if (!product) {
    return (<><TopBar back="/order" /><Empty icon="cup" title={t("This drink is not on the menu.", "Esta bebida no está en el menú.")} action={<Link href="/order" className="btn btn-secondary btn-sm">{t("Back to menu", "Volver al menú")}</Link>} /></>);
  }

  const groups = visibleGroups(product, selections);
  const choose = (g: ModifierGroupId, id: string, multi: boolean) => {
    haptic(5);
    setSelections((cur) => {
      if (multi) {
        const list = Array.isArray(cur[g]) ? (cur[g] as string[]) : [];
        return { ...cur, [g]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] };
      }
      const next = { ...cur, [g]: id };
      if (g === "temperature" && id === "iced" && !next.ice) next.ice = product.defaults.ice ?? "regular";
      return next;
    });
  };

  const submit = () => {
    const clean = sanitizeSelections(product, catalog.modifiers, selections);
    const note = instructions.trim() || undefined;
    if (existing) updateLine(existing.lineId, { selections: clean, quantity, instructions: note });
    else addLine({ lineId: uid(), kind: "coffee", productId: product.id, selections: clean, quantity, instructions: note });
    const recipe = { id: uid(), name: l(product.name), productId: product.id, selections: clean };
    if (asRitual) setRitual(recipe);
    if (asRecipe) saveRecipe(recipe);
    haptic(12);
    toast(existing ? t("Bag updated", "Bolsa actualizada") : asRitual ? t("Added — saved as your ritual", "Agregado — guardado como tu ritual") : t("Added to your bag", "Agregado a tu bolsa"));
    router.push(existing ? "/bag" : "/order");
  };

  const summary = describeSelections(product, catalog.modifiers, selections, locale);

  return (
    <div className="pb-[calc(env(safe-area-inset-bottom,0px)+104px)]">
      <div className="relative">
        <div className="absolute inset-x-0 top-0 z-10"><TopBar back transparent right={<FavButton productId={product.id} />} /></div>
        <ImageReveal><div className="h-[52dvh] min-h-[320px]"><ProductArt art={product.art} ratio="auto" alt={l(product.name)} priority /></div></ImageReveal>
      </div>

      <div className="px-6 pt-6">
        <div className="flex items-start justify-between gap-4">
          <h1 className="t-title">{l(product.name)}</h1>
          <AnimatePresence mode="wait" initial={false}>
            <motion.p key={unit} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.12 }} className="t-num pt-2 text-[17px]" aria-live="polite">{formatMoney(unit, locale)}</motion.p>
          </AnimatePresence>
        </div>
        <p className="t-label mt-3 text-ink-3">{l(product.notes)}</p>
        <p className="mt-4 text-ink-2">{l(product.description)}</p>
        {!product.available && <p role="status" className="mt-4 rounded-[var(--radius-sm)] bg-surface px-4 py-3 text-[14px]">{t("Unavailable right now. You can still save it as a favorite.", "No disponible por ahora. Puedes guardarla como favorita.")}</p>}
      </div>

      {groups.map((g) => {
        const group = catalog.modifiers[g];
        const options = optionsFor(product, group);
        const multi = group.type === "multi";
        const current = selections[g];
        return (
          <fieldset key={g} className="mt-8 px-6">
            <legend className="t-label mb-3 text-ink-3">{l(group.label)}</legend>
            {multi ? (
              <div className="border-t border-line">
                {options.map((o) => {
                  const on = Array.isArray(current) && current.includes(o.id);
                  return (
                    <button key={o.id} type="button" role="checkbox" aria-checked={on} onClick={() => choose(g, o.id, true)} className="flex min-h-[56px] w-full items-center justify-between border-b border-line text-left">
                      <span className="text-[15px]">{l(o.label)}</span>
                      <span className="flex items-center gap-4">
                        <span className="t-small t-num text-ink-3">+{formatMoney(o.price, locale)}</span>
                        <span className={`grid h-6 w-6 place-items-center rounded-full border transition-colors duration-200 ${on ? "border-inverse bg-inverse text-on-inverse" : "border-line-strong"}`}>{on && <Icon name="check" size={14} />}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div role="radiogroup" aria-label={l(group.label)} className={`grid gap-2 ${options.length <= 2 ? "grid-cols-2" : options.length === 3 ? "grid-cols-3" : g === "size" || g === "espresso" ? "grid-cols-4" : "grid-cols-3"}`}>
                {options.map((o) => {
                  const on = current === o.id;
                  return (
                    <button key={o.id} type="button" role="radio" aria-checked={on} onClick={() => choose(g, o.id, false)}
                      className={`relative flex min-h-[56px] flex-col items-center justify-center rounded-[var(--radius-sm)] border px-1 text-center transition-colors duration-200 ${on ? "border-inverse" : "border-line"}`}>
                      {on && <motion.span layoutId={`sel-${g}`} className="absolute inset-0 rounded-[var(--radius-sm)] bg-inverse" transition={spring} />}
                      <span className={`relative text-[14px] leading-tight ${on ? "text-on-inverse" : ""}`}>{l(o.label)}</span>
                      {o.price !== 0 && <span className={`t-num relative mt-0.5 text-[11px] ${on ? "text-on-inverse/70" : "text-ink-3"}`}>{o.price > 0 ? "+" : ""}{formatMoney(o.price, locale)}</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </fieldset>
        );
      })}

      <div className="mt-8 px-6">
        <label className="block">
          <span className="t-label mb-3 block text-ink-3">{t("Special instructions", "Instrucciones especiales")}</span>
          <textarea className="field" maxLength={140} value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder={t("Anything we should know?", "¿Algo que debamos saber?")} />
        </label>

        <div className="mt-8 flex items-center justify-between">
          <span className="t-label text-ink-3">{t("Quantity", "Cantidad")}</span>
          <Stepper value={quantity} onChange={setQuantity} label={t("Quantity", "Cantidad")} />
        </div>

        {product.modifiers.length > 0 && (
          <div className="mt-8 border-t border-line">
            <div className="flex min-h-[64px] items-center justify-between gap-4 border-b border-line">
              <span><span className="block text-[15px]">{t("Make this my daily ritual", "Hacerlo mi ritual diario")}</span><span className="t-small block text-ink-3">{t("Shown on Home as “Your usual?”", "Aparece en Inicio como «¿Lo de siempre?»")}</span></span>
              <Switch checked={asRitual} onChange={setAsRitual} label={t("Make this my daily ritual", "Hacerlo mi ritual diario")} />
            </div>
            <div className="flex min-h-[64px] items-center justify-between gap-4 border-b border-line">
              <span><span className="block text-[15px]">{t("Save this recipe", "Guardar esta receta")}</span><span className="t-small block text-ink-3">{summary.slice(0, 4).join(" · ")}</span></span>
              <Switch checked={asRecipe} onChange={setAsRecipe} label={t("Save this recipe", "Guardar esta receta")} />
            </div>
          </div>
        )}
      </div>

      <div className="safe-b fixed inset-x-0 bottom-0 z-40 mx-auto max-w-[520px] border-t border-line bg-bg px-6 pt-4">
        <button type="button" className="btn btn-primary mb-4 w-full" disabled={!product.available} onClick={submit}>
          <span>{!product.available ? t("Unavailable", "No disponible") : existing ? t("Update bag", "Actualizar bolsa") : t("Add to bag", "Agregar a la bolsa")}</span>
          {product.available && <><span aria-hidden="true">—</span><span className="t-num">{formatMoney(unit * quantity, locale)}</span></>}
        </button>
      </div>
    </div>
  );
}
