"use client";
import Link from "next/link";
import { ProductArt } from "./art";
import { FavButton, ImageReveal } from "./ui";
import { useData, useT } from "@/lib/client/app";
import type { CoffeeLine, CoffeeProduct, MerchProduct } from "@/lib/types";
import { coffeeUnitPrice, describeSelections, formatMoney, optionsFor, sanitizeSelections } from "@/lib/pricing";

export function CoffeeCard({ product, compact }: { product: CoffeeProduct; compact?: boolean }) {
  const { t, l, locale } = useT();
  const hasOptions = product.modifiers.includes("size");
  const min = useMinPrice(product);
  return (
    <div className={`relative ${product.available ? "" : "opacity-55"}`}>
    <FavButton productId={product.id} className="absolute right-0.5 top-0.5 z-10 text-ink" />
    <Link href={`/order/${product.slug}`} className="group block" aria-label={`${l(product.name)}, ${formatMoney(product.price, locale)}`}>
      <div className="relative">
        <ImageReveal className="rounded-[var(--radius-sm)]"><ProductArt art={product.art} /></ImageReveal>
        {!product.available && <span className="t-label absolute bottom-3 left-3 bg-bg px-2 py-1.5">{t("Sold out", "Agotado")}</span>}
        {product.available && product.isNew && <span className="t-label absolute bottom-3 left-3 bg-bg px-2 py-1.5">{t("New", "Nuevo")}</span>}
      </div>
      <div className="pt-3">
        <h3 className="text-[15px] leading-snug">{l(product.name)}</h3>
        {!compact && <p className="t-small mt-1 line-clamp-2 text-ink-3">{l(product.description)}</p>}
        <p className="t-small t-num mt-1.5 text-ink-2">{hasOptions ? t("From ", "Desde ") : ""}{formatMoney(hasOptions ? min : product.price, locale)}</p>
      </div>
    </Link>
    </div>
  );
}

function useMinPrice(p: CoffeeProduct) {
  const { catalog } = useData();
  return p.price + Math.min(...optionsFor(p, catalog.modifiers.size).map((o) => o.price));
}

export function MerchCard({ product }: { product: MerchProduct }) {
  const { t, l, locale } = useT();
  const soldOut = !product.available || product.variants.every((v) => v.stock === 0);
  return (
    <div className="relative">
    <FavButton productId={product.id} className="absolute right-0.5 top-0.5 z-10 text-ink" />
    <Link href={`/shop/${product.slug}`} className="group block" aria-label={`${l(product.name)}, ${formatMoney(product.price, locale)}`}>
      <div className="relative">
        <ImageReveal className="rounded-[var(--radius-sm)]"><ProductArt art={product.gallery[0]} /></ImageReveal>
        {(soldOut || product.limited || product.isNew) && (
          <span className="t-label absolute bottom-3 left-3 bg-bg px-2 py-1.5">{soldOut ? t("Sold out", "Agotado") : product.limited ? t("Limited", "Limitada") : t("New", "Nuevo")}</span>
        )}
      </div>
      <div className="pt-3">
        <h3 className="text-[15px] leading-snug">{l(product.name)}</h3>
        <p className="t-small t-num mt-1.5 text-ink-2">{formatMoney(product.price, locale)}</p>
        {product.colors.length > 1 && (
          <div className="mt-2 flex gap-1.5" aria-label={t(`${product.colors.length} colors`, `${product.colors.length} colores`)}>
            {product.colors.map((c) => <span key={c.id} className="h-3 w-3 rounded-full border border-line-strong" style={{ background: c.swatch }} />)}
          </div>
        )}
      </div>
    </Link>
    </div>
  );
}

/** Horizontal, edge-bleeding rail. */
export function Rail({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div role="list" aria-label={label} className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-6 px-6 pb-1">
      {children}
    </div>
  );
}
export const RailItem = ({ children, wide }: { children: React.ReactNode; wide?: boolean }) => (
  <div role="listitem" className={`shrink-0 snap-start ${wide ? "w-[72%]" : "w-[44%]"}`}>{children}</div>
);

/** Price + readable summary for a saved coffee configuration, validated against the live catalog. */
export function useCoffeeSummary(productId?: string, selections?: CoffeeLine["selections"]) {
  const { catalog } = useData();
  const { locale } = useT();
  const product = catalog.coffee.find((p) => p.id === productId);
  if (!product) return null;
  const clean = sanitizeSelections(product, catalog.modifiers, selections ?? {});
  return { product, selections: clean, price: coffeeUnitPrice(product, catalog.modifiers, clean), detail: describeSelections(product, catalog.modifiers, clean, locale) };
}
