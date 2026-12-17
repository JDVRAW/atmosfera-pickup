"use client";
import Link from "next/link";
import { useState } from "react";
import { ProductArt } from "@/components/art";
import { MerchCard } from "@/components/product";
import { BagIconLink } from "@/components/shell";
import { Chip, Empty, ImageReveal } from "@/components/ui";
import { useData, useT } from "@/lib/client/app";
import { MERCH_CATEGORIES, SHOP_HERO } from "@/lib/config/catalog";
import type { MerchCategory } from "@/lib/types";

export default function ShopPage() {
  const { catalog } = useData();
  const { t, l } = useT();
  const [category, setCategory] = useState<MerchCategory | "all">("all");
  const products = catalog.merch.filter((p) => category === "all" || p.category === category);
  const hero = catalog.merch.find((p) => p.isNew) ?? catalog.merch[0];
  const categories = MERCH_CATEGORIES.filter((c) => catalog.merch.some((p) => p.category === c.id));

  return (
    <div>
      <div className="safe-t flex h-16 items-center justify-between px-6">
        <h1 className="t-title">{t("Shop", "Tienda")}</h1>
        <BagIconLink className="-mr-3" />
      </div>

      {category === "all" && hero && (
        <Link href={`/shop/${hero.slug}`} className="block" aria-label={l(hero.name)}>
          <ImageReveal><ProductArt art={SHOP_HERO} ratio="4/5" priority /></ImageReveal>
          <div className="px-6 pb-4 pt-6">
            <p className="t-label text-ink-3">{t("The Atelier collection", "Colección Atelier")}</p>
            <p className="t-title mt-2">{t("Objects for the everyday ritual.", "Objetos para el ritual diario.")}</p>
            <span className="btn btn-quiet mt-1">{t("Discover", "Descubrir")}</span>
          </div>
        </Link>
      )}

      <div className="sticky top-0 z-20 bg-bg/95 py-3">
        <div role="tablist" aria-label={t("Categories", "Categorías")} className="no-scrollbar flex gap-2 overflow-x-auto px-6">
          <Chip active={category === "all"} onClick={() => setCategory("all")} role="tab" aria-selected={category === "all"} aria-pressed={undefined}>{t("All", "Todo")}</Chip>
          {categories.map((c) => <Chip key={c.id} active={category === c.id} onClick={() => setCategory(c.id)} role="tab" aria-selected={category === c.id} aria-pressed={undefined}>{l(c.label)}</Chip>)}
        </div>
      </div>

      {products.length === 0 ? (
        <Empty icon="shop" title={t("Nothing here yet.", "Aún no hay nada aquí.")} body={t("New pieces arrive every season.", "Cada temporada llegan piezas nuevas.")} />
      ) : (
        <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-10 px-6">
          {products.map((p) => <li key={p.id}><MerchCard product={p} /></li>)}
        </ul>
      )}

      <p className="t-small mx-6 mt-12 border-t border-line pt-6 text-ink-3">{t("Pick up in store with your coffee, or have it shipped. Free shipping on orders over $150.", "Recoge en tienda con tu café o recíbelo en casa. Envío gratis en pedidos mayores a $150.")}</p>
    </div>
  );
}
