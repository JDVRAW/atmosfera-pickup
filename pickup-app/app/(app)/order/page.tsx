"use client";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { PickupLine } from "@/components/pickup";
import { CoffeeCard } from "@/components/product";
import { BagIconLink } from "@/components/shell";
import { Chip, Empty, Sheet, Switch } from "@/components/ui";
import { useData, useT } from "@/lib/client/app";
import { useStore } from "@/lib/client/store";
import { COFFEE_CATEGORIES } from "@/lib/config/catalog";
import type { CoffeeCategory, Dietary } from "@/lib/types";

const DIETARY: { id: Dietary; en: string; es: string }[] = [
  { id: "vegan", en: "Vegan", es: "Vegano" },
  { id: "dairy-free", en: "Dairy-free", es: "Sin lácteos" },
  { id: "gluten-free", en: "Gluten-free", es: "Sin gluten" },
  { id: "caffeine-free", en: "Caffeine-free", es: "Sin cafeína" },
];

export default function OrderPage() {
  const { catalog } = useData();
  const { t, l } = useT();
  const favorites = useStore((s) => s.favorites);
  const [category, setCategory] = useState<CoffeeCategory>("signature");
  const [query, setQuery] = useState("");
  const [diet, setDiet] = useState<Dietary[]>([]);
  const [favOnly, setFavOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const q = query.trim().toLowerCase();
  const filtering = q.length > 0 || diet.length > 0 || favOnly;
  const products = useMemo(() => catalog.coffee.filter((p) => {
    if (q && !`${p.name.en} ${p.name.es} ${p.description.en} ${p.description.es} ${p.notes.en}`.toLowerCase().includes(q)) return false;
    if (!q && !favOnly && diet.length === 0 && p.category !== category) return false;
    if (diet.some((d) => !p.dietary.includes(d))) return false;
    if (favOnly && !favorites.includes(p.id)) return false;
    return true;
  }), [catalog.coffee, q, diet, favOnly, favorites, category]);
  const activeFilters = diet.length + (favOnly ? 1 : 0);

  return (
    <div>
      <div className="safe-t px-6">
        <div className="flex h-16 items-center justify-between">
          <h1 className="t-title">{t("Order", "Ordenar")}</h1>
          <BagIconLink className="-mr-3" />
        </div>
        <div className="border-y border-line py-1"><PickupLine /></div>
        <div className="mt-4 flex gap-2">
          <label className="relative flex-1">
            <span className="sr-only">{t("Search the menu", "Buscar en el menú")}</span>
            <Icon name="search" size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-3" />
            <input type="search" inputMode="search" enterKeyHint="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Search the menu", "Buscar en el menú")} className="field pl-11" />
          </label>
          <button type="button" onClick={() => setFiltersOpen(true)} aria-label={t(`Filters, ${activeFilters} active`, `Filtros, ${activeFilters} activos`)}
            className={`relative grid h-[52px] w-[52px] shrink-0 place-items-center rounded-[var(--radius-sm)] border ${activeFilters ? "border-inverse bg-inverse text-on-inverse" : "border-line bg-surface"}`}>
            <Icon name="sliders" size={20} />
          </button>
        </div>
      </div>

      {!filtering && (
        <div className="sticky top-0 z-20 mt-4 bg-bg/95 py-3">
          <div role="tablist" aria-label={t("Categories", "Categorías")} className="no-scrollbar flex gap-2 overflow-x-auto px-6">
            {COFFEE_CATEGORIES.map((c) => (
              <Chip key={c.id} active={category === c.id} onClick={() => setCategory(c.id)} role="tab" aria-selected={category === c.id} aria-pressed={undefined}>{l(c.label)}</Chip>
            ))}
          </div>
        </div>
      )}

      {filtering && (
        <p className="t-label mt-6 px-6 text-ink-3" aria-live="polite">{products.length} {t(products.length === 1 ? "result" : "results", products.length === 1 ? "resultado" : "resultados")}</p>
      )}

      {products.length === 0 ? (
        <Empty icon="search" title={t("Nothing matches.", "Sin coincidencias.")} body={t("Try a different word or clear your filters.", "Prueba otra palabra o quita los filtros.")}
          action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => { setQuery(""); setDiet([]); setFavOnly(false); }}>{t("Clear all", "Limpiar todo")}</button>} />
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-8 px-6">
          {products.map((p) => <li key={p.id}><CoffeeCard product={p} /></li>)}
        </ul>
      )}

      <Sheet open={filtersOpen} onClose={() => setFiltersOpen(false)} title={t("Filters", "Filtros")}
        footer={<div className="flex gap-3"><button type="button" className="btn btn-secondary flex-1" onClick={() => { setDiet([]); setFavOnly(false); }}>{t("Reset", "Restablecer")}</button><button type="button" className="btn btn-primary flex-1" onClick={() => setFiltersOpen(false)}>{t("Show results", "Ver resultados")}</button></div>}>
        <div className="flex items-center justify-between border-y border-line py-4">
          <span className="text-[15px]">{t("Favorites only", "Solo favoritos")}</span>
          <Switch checked={favOnly} onChange={setFavOnly} label={t("Favorites only", "Solo favoritos")} />
        </div>
        <p className="t-label mb-3 mt-6 text-ink-3">{t("Dietary", "Dieta")}</p>
        <div className="flex flex-wrap gap-2">
          {DIETARY.map((d) => <Chip key={d.id} active={diet.includes(d.id)} onClick={() => setDiet((cur) => (cur.includes(d.id) ? cur.filter((x) => x !== d.id) : [...cur, d.id]))}>{t(d.en, d.es)}</Chip>)}
        </div>
      </Sheet>
    </div>
  );
}
