"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProductArt } from "@/components/art";
import { Icon } from "@/components/icons";
import { PickupLine } from "@/components/pickup";
import { CoffeeCard, MerchCard, Rail, RailItem, useCoffeeSummary } from "@/components/product";
import { BagIconLink, BrandHeader } from "@/components/shell";
import { ImageReveal, Reveal, SectionHeader } from "@/components/ui";
import { haptic } from "@/lib/client/api";
import { useApp, useData, useT } from "@/lib/client/app";
import { reorder, useOrders, type PublicOrder } from "@/lib/client/orders";
import { uid, useStore } from "@/lib/client/store";
import { FEATURED_ORIGIN, JOURNAL } from "@/lib/config/brand";
import { formatMoney } from "@/lib/pricing";
import { tierProgress } from "@/lib/rewards";

function greeting(t: (en: string, es: string) => string) {
  const h = new Date().getHours();
  return h < 12 ? t("Good morning", "Buenos días") : h < 19 ? t("Good afternoon", "Buenas tardes") : t("Good evening", "Buenas noches");
}

export default function Home() {
  const { catalog, user, tiers } = useData();
  const { t, l, locale } = useT();
  const guest = useStore((s) => s.guest);
  const favorites = useStore((s) => s.favorites);
  const activeOrderId = useStore((s) => s.activeOrderId);
  const { orders } = useOrders();
  const first = (user?.name || guest.name).split(" ")[0];

  const seasonal = catalog.coffee.filter((p) => p.seasonal);
  const signature = catalog.coffee.filter((p) => p.category === "signature");
  const newMerch = catalog.merch.filter((p) => p.isNew || p.limited).concat(catalog.merch.filter((p) => !p.isNew && !p.limited)).slice(0, 5);
  const favs = [...catalog.coffee, ...catalog.merch].filter((p) => favorites.includes(p.id));
  const active = orders?.find((o) => o.id === activeOrderId && ["received", "preparing", "ready"].includes(o.status));
  const past = orders?.filter((o) => o.lines.some((x) => x.kind !== "giftcard")).slice(0, 4) ?? [];
  const progress = tierProgress(tiers, user?.lifetimePoints ?? 0);

  return (
    <div>
      <div className="safe-t px-6">
        <div className="flex h-16 items-center"><div className="flex-1"><BrandHeader right={<BagIconLink className="-mr-3" />} /></div></div>
        <Reveal>
          <p className="t-label mt-6 text-ink-3">{greeting(t)}</p>
          <h1 className="t-title mt-2">{first ? first : t("Welcome", "Bienvenido")}.</h1>
        </Reveal>
        <div className="hairline mt-6 border-b border-line py-2"><PickupLine /></div>
      </div>

      {active && <ActiveOrder order={active} />}

      {/* Hero */}
      <section className="relative mt-8" aria-labelledby="hero-title">
        <ImageReveal><ProductArt art={{ kind: "latte", tone: "stone", accent: "#B98E62" }} ratio="4/5" priority /></ImageReveal>
        <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/45 via-black/0 to-transparent p-6 text-bone">
          <h2 id="hero-title" className="t-display">{t("Your daily ritual.", "Tu ritual diario.")}</h2>
          <p className="mt-3 text-[15px] text-bone/85">{t("Made with intention.", "Hecho con intención.")}</p>
          <Link href="/order" className="btn btn-light mt-6 self-start">{t("Order ahead", "Ordena con anticipación")}</Link>
        </div>
      </section>

      <Ritual />

      {past.length > 0 && (
        <section className="mt-14">
          <SectionHeader label={t("Smart reorder", "Reordenar")} title={t("Order again", "Pídelo de nuevo")} href="/profile?view=orders" action={t("History", "Historial")} />
          <Rail label={t("Previous orders", "Pedidos anteriores")}>
            {past.map((o) => <RailItem key={o.id} wide><OrderAgainCard order={o} /></RailItem>)}
          </Rail>
        </section>
      )}

      {favs.length > 0 && (
        <section className="mt-14">
          <SectionHeader title={t("Your favorites", "Tus favoritos")} />
          <Rail label={t("Favorites", "Favoritos")}>
            {favs.map((p) => <RailItem key={p.id}>{p.kind === "coffee" ? <CoffeeCard product={p} compact /> : <MerchCard product={p} />}</RailItem>)}
          </Rail>
        </section>
      )}

      <section className="mt-14">
        <SectionHeader label={t("Winter", "Invierno")} title={t("Seasonal selections", "Selección de temporada")} href="/order" action={t("Menu", "Menú")} />
        <Rail label={t("Seasonal selections", "Selección de temporada")}>
          {seasonal.map((p) => <RailItem key={p.id} wide><CoffeeCard product={p} /></RailItem>)}
        </Rail>
      </section>

      <section className="mt-14">
        <SectionHeader title={t("Signature drinks", "Bebidas de firma")} href="/order" action={t("All", "Todo")} />
        <Rail label={t("Signature drinks", "Bebidas de firma")}>
          {signature.map((p) => <RailItem key={p.id}><CoffeeCard product={p} compact /></RailItem>)}
        </Rail>
      </section>

      <section className="mt-14">
        <SectionHeader label={t("The collection", "La colección")} title={t("New merchandise", "Nueva mercancía")} href="/shop" action={t("Shop", "Tienda")} />
        <Rail label={t("New merchandise", "Nueva mercancía")}>
          {newMerch.map((p) => <RailItem key={p.id}><MerchCard product={p} /></RailItem>)}
        </Rail>
      </section>

      {/* Rewards progress */}
      <Reveal className="mx-6 mt-14">
        <Link href="/rewards" className="block rounded-[var(--radius-md)] bg-inverse p-6 text-on-inverse">
          <div className="flex items-center justify-between">
            <p className="t-label opacity-70">ATMOSFÉRA Club</p>
            <Icon name="chevronRight" size={16} className="opacity-70" />
          </div>
          {user ? (
            <>
              <p className="t-title t-num mt-5">{user.points.toLocaleString()} <span className="text-[15px] font-sans opacity-70">{t("points", "puntos")}</span></p>
              <div className="mt-5 h-px w-full bg-on-inverse/20"><div className="h-px bg-on-inverse" style={{ width: `${Math.round(progress.ratio * 100)}%` }} /></div>
              <p className="t-small mt-3 opacity-70">{progress.next ? t(`${progress.remaining.toLocaleString()} points to ${l(progress.next.name)}`, `${progress.remaining.toLocaleString()} puntos para ${l(progress.next.name)}`) : l(progress.current.name)}</p>
            </>
          ) : (
            <>
              <p className="t-heading mt-5">{t("Every cup counts.", "Cada taza cuenta.")}</p>
              <p className="t-small mt-2 opacity-70">{t("Join to earn points, birthday drinks and early access.", "Únete para ganar puntos, bebidas de cumpleaños y acceso anticipado.")}</p>
            </>
          )}
        </Link>
      </Reveal>

      {/* Featured origin */}
      <section className="mt-14" aria-labelledby="origin-title">
        <ImageReveal><img src="/photos/origin-beans.webp" alt={t("A kraft bag of coffee resting on stone, with roasted beans scattered in front", "Una bolsa kraft de café sobre piedra, con granos tostados al frente")} loading="lazy" className="aspect-[4/5] w-full object-cover" /></ImageReveal>
        <div className="px-6 pt-6">
          <p className="t-label text-ink-3">{t("Featured origin", "Origen destacado")}</p>
          <h2 id="origin-title" className="t-title mt-2">{FEATURED_ORIGIN.name}</h2>
          <p className="mt-1 text-ink-2">{FEATURED_ORIGIN.region}</p>
          <dl className="mt-6 grid grid-cols-3 gap-4 border-y border-line py-4">
            {[[t("Altitude", "Altitud"), FEATURED_ORIGIN.altitude], [t("Variety", "Variedad"), FEATURED_ORIGIN.variety], [t("Process", "Proceso"), l(FEATURED_ORIGIN.process)]].map(([k, v]) => (
              <div key={k}><dt className="t-label text-ink-3">{k}</dt><dd className="mt-2 text-[15px]">{v}</dd></div>
            ))}
          </dl>
          <p className="mt-4 text-ink-2">{l(FEATURED_ORIGIN.notes)}</p>
          <Link href={`/journal/${FEATURED_ORIGIN.journalSlug}`} className="btn btn-quiet mt-2">{t("Read the story", "Leer la historia")}</Link>
        </div>
      </section>

      {/* Journal, Radio, Gifting */}
      <section className="mt-14">
        <SectionHeader title={t("The Journal", "El Diario")} href="/journal" action={t("All", "Todo")} />
        <div className="px-6">
          {JOURNAL.slice(0, 3).map((j) => (
            <Link key={j.slug} href={`/journal/${j.slug}`} className="hairline flex items-center gap-4 py-4 last:border-b last:border-line">
              <div className="min-w-0 flex-1">
                <p className="t-label text-ink-3">{l(j.category)}</p>
                <h3 className="t-subhead mt-2">{l(j.title)}</h3>
              </div>
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-[var(--radius-sm)]"><ProductArt art={j.art} ratio="1/1" /></div>
            </Link>
          ))}
        </div>
      </section>

      <div className="mt-10 px-6">
        <Link href="/radio" className="hairline flex min-h-[68px] items-center gap-4">
          <Icon name="music" size={20} className="text-ink-2" />
          <span className="flex-1"><span className="block text-[15px]">ATMOSFÉRA Radio</span><span className="t-small block text-ink-3">{t("The sound of the shop, curated", "El sonido de la tienda, curado")}</span></span>
          <Icon name="chevronRight" size={16} className="text-ink-3" />
        </Link>
        <Link href="/gift" className="hairline flex min-h-[68px] items-center gap-4 border-b border-line">
          <Icon name="gift" size={20} className="text-ink-2" />
          <span className="flex-1"><span className="block text-[15px]">{t("Send a coffee", "Regala un café")}</span><span className="t-small block text-ink-3">{t("Digital gift cards, delivered by email", "Tarjetas de regalo digitales, por correo")}</span></span>
          <Icon name="chevronRight" size={16} className="text-ink-3" />
        </Link>
      </div>
      <p className="t-label mt-12 text-center text-ink-3">{locale === "es" ? "Hecho con intención" : "Made with intention"}</p>
    </div>
  );
}

/** DAILY RITUAL — the saved usual, one tap from the bag. */
function Ritual() {
  const ritual = useStore((s) => s.ritual);
  const addLine = useStore((s) => s.addLine);
  const summary = useCoffeeSummary(ritual?.productId, ritual?.selections);
  const { t, l, locale } = useT();
  const { toast } = useApp();
  const router = useRouter();

  if (!ritual || !summary) {
    return (
      <Reveal className="mx-6 mt-14 border-y border-line py-6">
        <p className="t-label text-ink-3">{t("Daily ritual", "Ritual diario")}</p>
        <h2 className="t-heading mt-2">{t("Your usual?", "¿Lo de siempre?")}</h2>
        <p className="mt-2 text-ink-2">{t("Save a drink exactly how you like it. It will wait here, one tap away.", "Guarda una bebida justo como te gusta. Te esperará aquí, a un toque.")}</p>
        <Link href="/order" className="btn btn-quiet mt-2">{t("Choose your ritual", "Elige tu ritual")}</Link>
      </Reveal>
    );
  }
  const { product, detail, price, selections } = summary;
  const unavailable = !product.available;
  return (
    <Reveal className="mx-6 mt-14">
      <p className="t-label text-ink-3">{t("Daily ritual", "Ritual diario")}</p>
      <h2 className="t-heading mt-2">{t("Your usual?", "¿Lo de siempre?")}</h2>
      <div className="mt-5 flex gap-4 border-y border-line py-5">
        <Link href={`/order/${product.slug}`} className="h-24 w-20 shrink-0 overflow-hidden rounded-[var(--radius-sm)]"><ProductArt art={product.art} /></Link>
        <div className="min-w-0 flex-1">
          <h3 className="t-subhead">{selections.temperature === "iced" ? t("Iced ", "") : ""}{l(product.name)}{selections.temperature === "iced" && locale === "es" ? " frío" : ""}</h3>
          <p className="t-small mt-1 text-ink-2">{detail.filter((d) => !/^(Hot|Iced|Caliente|Frío)$/.test(d)).slice(0, 3).join(" / ")}</p>
          <p className="t-small t-num mt-2 text-ink-3">{unavailable ? t("Unavailable today", "No disponible hoy") : formatMoney(price, locale)}</p>
        </div>
      </div>
      <button type="button" disabled={unavailable} className="btn btn-primary mt-5 w-full"
        onClick={() => { haptic(); addLine({ lineId: uid(), kind: "coffee", productId: product.id, selections, quantity: 1 }); toast(t("Added to your bag", "Agregado a tu bolsa")); router.push("/bag"); }}>
        {t("Order again", "Pedir de nuevo")}
      </button>
    </Reveal>
  );
}

function OrderAgainCard({ order }: { order: PublicOrder }) {
  const { catalog } = useData();
  const { t, l, locale } = useT();
  const { toast } = useApp();
  const router = useRouter();
  const lines = order.lines.filter((x) => x.kind !== "giftcard");
  const firstProduct = [...catalog.coffee, ...catalog.merch].find((p) => p.id === lines[0]?.productId);
  const art = firstProduct ? (firstProduct.kind === "coffee" ? firstProduct.art : firstProduct.gallery[0]) : null;
  return (
    <div className="flex gap-4 rounded-[var(--radius-md)] bg-surface p-4">
      <div className="h-20 w-16 shrink-0 overflow-hidden rounded-[var(--radius-sm)]">{art && <ProductArt art={art} />}</div>
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="truncate text-[15px]">{l(lines[0].name)}{lines.length > 1 ? ` +${lines.length - 1}` : ""}</h3>
        <p className="t-small truncate text-ink-3">{lines[0].detail.slice(0, 3).join(" · ") || new Date(order.createdAt).toLocaleDateString(locale)}</p>
        <button type="button" className="t-label mt-auto flex min-h-11 items-center gap-2 self-start"
          onClick={() => { haptic(); reorder(order); toast(t("Added — we will re-check prices at the bag", "Agregado — revisaremos precios en la bolsa")); router.push("/bag"); }}>
          <Icon name="repeat" size={16} />{t("Reorder", "Reordenar")}
        </button>
      </div>
    </div>
  );
}

function ActiveOrder({ order }: { order: PublicOrder }) {
  const { t } = useT();
  const label = order.status === "ready" ? t("Your coffee is ready.", "Tu café está listo.") : order.status === "preparing" ? t("Preparing your order", "Preparando tu pedido") : t("Order received", "Pedido recibido");
  return (
    <Link href={`/orders/${order.id}`} className="mx-6 mt-6 flex min-h-[60px] items-center gap-4 rounded-[var(--radius-md)] bg-surface px-4">
      <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-positive opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-positive" /></span>
      <span className="flex-1"><span className="block text-[15px]">{label}</span><span className="t-small t-num block text-ink-3">{t("Order", "Pedido")} {order.number}</span></span>
      <Icon name="chevronRight" size={16} className="text-ink-3" />
    </Link>
  );
}
