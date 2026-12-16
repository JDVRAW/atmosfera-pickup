"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ProductArt } from "@/components/art";
import { Icon } from "@/components/icons";
import { MerchCard, Rail, RailItem } from "@/components/product";
import { BagIconLink } from "@/components/shell";
import { Empty, FavButton, Sheet, Stepper, TopBar } from "@/components/ui";
import { haptic } from "@/lib/client/api";
import { useApp, useData, useSelectedStore, useT } from "@/lib/client/app";
import { uid, useStore } from "@/lib/client/store";
import { formatMoney } from "@/lib/pricing";
import { tierProgress } from "@/lib/rewards";

export default function MerchDetail() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { catalog, user, tiers } = useData();
  const store = useSelectedStore();
  const { toast } = useApp();
  const { t, l, locale } = useT();
  const addLine = useStore((s) => s.addLine);
  const product = catalog.merch.find((p) => p.slug === slug);

  const firstInStock = product?.variants.find((v) => v.stock > 0);
  const [color, setColor] = useState(firstInStock?.color ?? product?.colors[0]?.id ?? "");
  const [size, setSize] = useState<string | null>(product && product.sizes.length === 1 ? product.sizes[0] : null);
  const [fulfillment, setFulfillment] = useState<"pickup" | "ship">("pickup");
  const [quantity, setQuantity] = useState(1);
  const [slide, setSlide] = useState(0);
  const [guide, setGuide] = useState(false);
  const [open, setOpen] = useState<string | null>("material");
  const [sizeError, setSizeError] = useState(false);
  const gallery = useRef<HTMLDivElement>(null);

  if (!product) {
    return (<><TopBar back="/shop" /><Empty icon="shop" title={t("This piece is no longer available.", "Esta pieza ya no está disponible.")} action={<Link href="/shop" className="btn btn-secondary btn-sm">{t("Back to shop", "Volver a la tienda")}</Link>} /></>);
  }

  const variant = product.variants.find((v) => v.color === color && v.size === size);
  const stockFor = (s: string) => product.variants.find((v) => v.color === color && v.size === s)?.stock ?? 0;
  const tier = tierProgress(tiers, user?.lifetimePoints ?? 0).current;
  const locked = !!product.membersOnly && (!user || tier.id === "member");
  const related = catalog.merch.filter((p) => p.id !== product.id && (p.category === product.category || p.isNew)).concat(catalog.merch.filter((p) => p.id !== product.id)).filter((p, i, a) => a.indexOf(p) === i).slice(0, 4);
  const max = Math.min(10, variant?.stock ?? 10);

  const availability = !product.available ? t("Unavailable", "No disponible")
    : !variant ? (product.variants.some((v) => v.color === color && v.stock > 0) ? t("Select a size", "Elige una talla") : t("Sold out in this color", "Agotado en este color"))
    : variant.stock === 0 ? t("Sold out", "Agotado")
    : variant.stock <= 3 ? t(`Only ${variant.stock} left`, `Solo quedan ${variant.stock}`)
    : t("In stock", "Disponible");

  const add = () => {
    if (!variant) { setSizeError(true); haptic(20); return; }
    addLine({ lineId: uid(), kind: "merch", productId: product.id, sku: variant.sku, quantity: Math.min(quantity, variant.stock), fulfillment });
    haptic(12);
    toast(t("Added to your bag", "Agregado a tu bolsa"));
    router.push("/shop");
  };

  const sections = [
    { id: "material", title: t("Material", "Material"), body: l(product.material) },
    { id: "care", title: t("Care", "Cuidado"), body: l(product.care) },
    { id: "delivery", title: t("Pickup & shipping", "Recogida y envío"), body: t(`Pick up at ${store.name} with your coffee, usually ready the same day. Shipping takes 3–5 business days.`, `Recoge en ${store.name} con tu café, normalmente el mismo día. El envío tarda de 3 a 5 días hábiles.`) },
  ];

  return (
    <div className="pb-[calc(env(safe-area-inset-bottom,0px)+104px)]">
      <div className="relative">
        <div className="absolute inset-x-0 top-0 z-10"><TopBar back transparent right={<><FavButton productId={product.id} /><BagIconLink /></>} /></div>
        <div ref={gallery} role="region" aria-roledescription="carousel" aria-label={t("Product images", "Imágenes del producto")} tabIndex={0}
          className="no-scrollbar flex h-[78dvh] min-h-[420px] snap-x snap-mandatory overflow-x-auto"
          onScroll={(e) => setSlide(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
          {product.gallery.map((art, i) => (
            <div key={i} className="h-full w-full shrink-0 snap-center" role="group" aria-roledescription="slide" aria-label={`${i + 1} / ${product.gallery.length}`}>
              <ProductArt art={art} ratio="auto" alt={`${l(product.name)} — ${i + 1}`} priority={i === 0} />
            </div>
          ))}
        </div>
        {product.gallery.length > 1 && (
          <div className="absolute inset-x-0 bottom-4 flex justify-center gap-1">
            {product.gallery.map((_, i) => (
              <button key={i} type="button" aria-label={t(`Image ${i + 1}`, `Imagen ${i + 1}`)} aria-current={slide === i} className="grid h-8 w-6 place-items-center"
                onClick={() => gallery.current?.scrollTo({ left: i * gallery.current.clientWidth, behavior: "smooth" })}>
                <span className={`block h-px transition-all duration-300 ${slide === i ? "w-6 bg-ink" : "w-3 bg-ink/40"}`} />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="px-6 pt-6">
        {(product.limited || product.isNew) && <p className="t-label mb-3 text-ink-3">{product.limited ? t("Limited collection", "Colección limitada") : t("New", "Nuevo")}</p>}
        <div className="flex items-start justify-between gap-4">
          <h1 className="t-title">{l(product.name)}</h1>
          <p className="t-num pt-2 text-[17px]">{formatMoney(product.price, locale)}</p>
        </div>
        <p className="mt-4 text-ink-2">{l(product.description)}</p>

        {product.colors.length > 0 && (
          <fieldset className="mt-8">
            <legend className="t-label mb-3 text-ink-3">{t("Color", "Color")} — <span className="normal-case tracking-normal text-ink">{l(product.colors.find((c) => c.id === color)?.label ?? product.colors[0].label)}</span></legend>
            <div role="radiogroup" className="flex gap-3">
              {product.colors.map((c) => (
                <button key={c.id} type="button" role="radio" aria-checked={color === c.id} aria-label={l(c.label)} onClick={() => { haptic(5); setColor(c.id); setQuantity(1); }}
                  className={`grid h-11 w-11 place-items-center rounded-full border transition-colors duration-200 ${color === c.id ? "border-ink" : "border-transparent"}`}>
                  <span className="h-8 w-8 rounded-full border border-line-strong" style={{ background: c.swatch }} />
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {product.sizes.length > 1 && (
          <fieldset className="mt-8">
            <div className="mb-3 flex items-center justify-between">
              <legend className="t-label text-ink-3">{t("Size", "Talla")}</legend>
              {product.sizeGuide && <button type="button" className="t-label -my-3 min-h-11 underline underline-offset-4" onClick={() => setGuide(true)}>{t("Size guide", "Guía de tallas")}</button>}
            </div>
            <div role="radiogroup" aria-invalid={sizeError} className={`grid gap-2 ${product.sizes.some((s) => s.length > 4) ? "grid-cols-1" : "grid-cols-5"}`}>
              {product.sizes.map((s) => {
                const out = stockFor(s) === 0;
                return (
                  <button key={s} type="button" role="radio" aria-checked={size === s} disabled={out} aria-label={`${s}${out ? t(", sold out", ", agotado") : ""}`}
                    onClick={() => { haptic(5); setSize(s); setSizeError(false); setQuantity(1); }}
                    className={`min-h-[52px] rounded-[var(--radius-sm)] border text-[14px] transition-colors duration-200 disabled:text-ink-3 disabled:line-through disabled:opacity-50 ${size === s ? "border-inverse bg-inverse text-on-inverse" : sizeError ? "border-critical" : "border-line"}`}>
                    {s}
                  </button>
                );
              })}
            </div>
            {sizeError && <p role="alert" className="t-small mt-2 text-critical">{t("Select a size to continue.", "Elige una talla para continuar.")}</p>}
          </fieldset>
        )}

        <p className="mt-6 flex items-center gap-2 text-[14px]" aria-live="polite">
          <span className={`inline-block h-1.5 w-1.5 rounded-full ${variant && variant.stock > 0 ? "bg-positive" : "bg-ink-3"}`} />{availability}
        </p>

        <fieldset className="mt-8">
          <legend className="t-label mb-3 text-ink-3">{t("How would you like it?", "¿Cómo lo quieres?")}</legend>
          <div role="radiogroup" className="grid grid-cols-2 gap-2">
            {([["pickup", "store", t("Pick up in store", "Recoger en tienda"), store.name], ["ship", "truck", t("Ship to me", "Enviar a domicilio"), t("3–5 business days", "3–5 días hábiles")]] as const).map(([id, icon, title, sub]) => (
              <button key={id} type="button" role="radio" aria-checked={fulfillment === id} onClick={() => { haptic(5); setFulfillment(id); }}
                className={`min-h-[84px] rounded-[var(--radius-sm)] border px-4 py-3 text-left transition-colors duration-200 ${fulfillment === id ? "border-inverse" : "border-line"}`}>
                <Icon name={icon} size={18} className="text-ink-2" />
                <span className="mt-2 block text-[14px]">{title}</span>
                <span className="t-small block truncate text-ink-3">{sub}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="mt-8 flex items-center justify-between">
          <span className="t-label text-ink-3">{t("Quantity", "Cantidad")}</span>
          <Stepper value={Math.min(quantity, Math.max(1, max))} onChange={setQuantity} max={Math.max(1, max)} label={t("Quantity", "Cantidad")} />
        </div>

        <div className="mt-10 border-t border-line">
          {sections.map((s) => (
            <div key={s.id} className="border-b border-line">
              <h2><button type="button" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)} className="flex min-h-[56px] w-full items-center justify-between text-[15px]">
                {s.title}<Icon name={open === s.id ? "minus" : "plus"} size={16} className="text-ink-3" />
              </button></h2>
              {open === s.id && <p className="pb-5 text-ink-2">{s.body}</p>}
            </div>
          ))}
        </div>
      </div>

      <section className="mt-14">
        <h2 className="t-heading mb-5 px-6">{t("Pairs well with", "Combina con")}</h2>
        <Rail label={t("Related products", "Productos relacionados")}>
          {related.map((p) => <RailItem key={p.id}><MerchCard product={p} /></RailItem>)}
        </Rail>
      </section>

      <div className="safe-b fixed inset-x-0 bottom-0 z-40 mx-auto max-w-[520px] border-t border-line bg-bg px-6 pt-4">
        {locked ? (
          <Link href={user ? "/rewards" : "/signin?next=/shop/" + product.slug} className="btn btn-primary mb-4 w-full">{user ? t("Reserved for Inner Circle", "Reservado para Inner Circle") : t("Sign in for member access", "Inicia sesión para acceder")}</Link>
        ) : (
          <button type="button" className="btn btn-primary mb-4 w-full" disabled={!product.available || (!!variant && variant.stock === 0)} onClick={add}>
            <span>{variant && variant.stock === 0 ? t("Sold out", "Agotado") : t("Add to bag", "Agregar a la bolsa")}</span>
            {!(variant && variant.stock === 0) && <><span aria-hidden="true">—</span><span className="t-num">{formatMoney(product.price * quantity, locale)}</span></>}
          </button>
        )}
      </div>

      <Sheet open={guide} onClose={() => setGuide(false)} title={t("Size guide", "Guía de tallas")}>
        <p className="mb-5 text-ink-2">{t("Cut oversized. Take your usual size for the intended fit, or one down for a closer one.", "Corte oversized. Elige tu talla habitual, o una menos para un ajuste más ceñido.")}</p>
        <table className="w-full text-left text-[14px]">
          <thead><tr className="t-label text-ink-3"><th scope="col" className="py-3 font-medium">{t("Size", "Talla")}</th><th scope="col" className="py-3 font-medium">{t("Chest", "Pecho")}</th><th scope="col" className="py-3 font-medium">{t("Length", "Largo")}</th></tr></thead>
          <tbody>{product.sizeGuide?.map((r) => <tr key={r.size} className="border-t border-line"><th scope="row" className="py-3 font-normal">{r.size}</th><td className="t-num py-3">{r.chest}</td><td className="t-num py-3">{r.length}</td></tr>)}</tbody>
        </table>
      </Sheet>
    </div>
  );
}
