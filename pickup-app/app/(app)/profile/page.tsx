"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ProductArt } from "@/components/art";
import { Icon } from "@/components/icons";
import { useCoffeeSummary } from "@/components/product";
import { Empty, ErrorState, Field, Row, Sheet, Spinner, Switch } from "@/components/ui";
import { api, haptic } from "@/lib/client/api";
import { useApp, useData, useSelectedStore, useT } from "@/lib/client/app";
import { reorder, useOrders } from "@/lib/client/orders";
import { uid, useStore, type SavedRecipe } from "@/lib/client/store";
import { isStaff } from "@/lib/permissions";
import { formatMoney } from "@/lib/pricing";
import { tierProgress } from "@/lib/rewards";
import type { ShippingAddress, User } from "@/lib/types";

type View = "orders" | "favorites" | "recipes" | "personal" | "payment" | "addresses" | "giftcards" | "notifications" | "language" | "appearance" | "support";

export default function Page() {
  return <Suspense><Profile /></Suspense>;
}

function Profile() {
  const { user, tiers, catalog } = useData();
  const { setUser, refresh, toast } = useApp();
  const { t, l, locale } = useT();
  const router = useRouter();
  const params = useSearchParams();
  const store = useSelectedStore();
  const s = useStore();
  const [view, setView] = useState<View | null>(null);
  useEffect(() => { const v = params.get("view") as View | null; if (v) setView(v); }, [params]);
  const close = () => { setView(null); if (params.get("view")) router.replace("/profile"); };

  const tier = tierProgress(tiers, user?.lifetimePoints ?? 0).current;
  const favorites = [...catalog.coffee, ...catalog.merch].filter((p) => s.favorites.includes(p.id));
  const themeLabel = { light: t("Light", "Claro"), dark: t("Dark", "Oscuro"), system: t("Automatic", "Automático") }[s.theme];
  const payLabel = { apple_pay: "Apple Pay", google_pay: "Google Pay", card: t("Card", "Tarjeta") }[s.preferredPayment];

  const signOut = async () => { await api("/api/auth/logout", { method: "POST" }); setUser(null); await refresh(); toast(t("Signed out", "Sesión cerrada")); };

  return (
    <div>
      <div className="safe-t px-6">
        <div className="flex h-16 items-center"><h1 className="t-title">{t("Profile", "Perfil")}</h1></div>
        {user ? (
          <div className="border-y border-line py-5">
            <p className="t-heading">{user.name}</p>
            <p className="t-small mt-1 text-ink-3">{user.email}</p>
            <p className="t-label mt-3 text-ink-2">{l(tier.name)} · <span className="t-num">{user.points.toLocaleString()}</span> {t("points", "puntos")}</p>
          </div>
        ) : (
          <div className="border-y border-line py-5">
            <p className="t-heading">{s.guest.name || t("Guest", "Invitado")}</p>
            <p className="mt-1 text-ink-2">{t("Sign in to earn points and keep your ritual across devices.", "Inicia sesión para ganar puntos y llevar tu ritual a todos tus dispositivos.")}</p>
            <div className="mt-4 flex gap-3"><Link href="/signin" className="btn btn-primary btn-sm flex-1">{t("Sign in", "Iniciar sesión")}</Link><Link href="/signin?mode=join" className="btn btn-secondary btn-sm flex-1">{t("Join", "Unirme")}</Link></div>
          </div>
        )}
      </div>

      <Group title={t("Orders", "Pedidos")}>
        <Row icon="receipt" title={t("Order history", "Historial de pedidos")} detail={t("Track, review and reorder", "Sigue, revisa y repite")} onClick={() => setView("orders")} />
        <Row icon="heart" title={t("Favorite drinks", "Bebidas favoritas")} detail={`${favorites.length}`} onClick={() => setView("favorites")} />
        <Row icon="bookmark" title={t("Saved recipes", "Recetas guardadas")} detail={s.ritual ? t(`Daily ritual: ${s.ritual.name}`, `Ritual diario: ${s.ritual.name}`) : `${s.recipes.length}`} onClick={() => setView("recipes")} />
      </Group>

      <Group title={t("Account", "Cuenta")}>
        <Row icon="user" title={t("Personal information", "Información personal")} onClick={() => setView("personal")} />
        <Row icon="card" title={t("Payment methods", "Métodos de pago")} detail={payLabel} onClick={() => setView("payment")} />
        <Row icon="truck" title={t("Shipping addresses", "Direcciones de envío")} detail={`${s.addresses.length}`} onClick={() => setView("addresses")} />
        <Row icon="store" title={t("Preferred store", "Tienda preferida")} detail={store.name} href="/pickup" />
        <Row icon="gift" title={t("Gift cards", "Tarjetas de regalo")} onClick={() => setView("giftcards")} />
      </Group>

      <Group title={t("Preferences", "Preferencias")}>
        <Row icon="bell" title={t("Notifications", "Notificaciones")} onClick={() => setView("notifications")} />
        <Row icon="globe" title={t("Language", "Idioma")} detail={locale === "es" ? "Español" : "English"} onClick={() => setView("language")} />
        <Row icon={s.theme === "dark" ? "moon" : "sun"} title={t("Appearance", "Apariencia")} detail={themeLabel} onClick={() => setView("appearance")} />
      </Group>

      <Group title={t("More", "Más")}>
        <Row icon="music" title="ATMOSFÉRA Radio" href="/radio" />
        <Row icon="book" title={t("The Journal", "El Diario")} href="/journal" />
        <Row icon="help" title={t("Customer support", "Atención al cliente")} onClick={() => setView("support")} />
        {isStaff(user?.role) && <Row icon="chart" title={t("Staff dashboard", "Panel del equipo")} href="/admin" />}
        {user && <Row icon="logout" title={t("Sign out", "Cerrar sesión")} onClick={signOut} right={<span />} />}
      </Group>
      <p className="t-label mt-10 text-center text-ink-3">ATMOSFÉRA · v0.1</p>

      <Sheet open={view === "orders"} onClose={close} title={t("Order history", "Historial de pedidos")} tall><OrdersView /></Sheet>

      <Sheet open={view === "favorites"} onClose={close} title={t("Favorites", "Favoritos")} tall>
        {favorites.length === 0 ? <Empty icon="heart" title={t("No favorites yet.", "Aún no hay favoritos.")} body={t("Tap the heart on anything you love.", "Toca el corazón en lo que te guste.")} /> : (
          <ul className="border-t border-line">{favorites.map((p) => (
            <li key={p.id} className="flex items-center gap-4 border-b border-line py-3">
              <Link href={p.kind === "coffee" ? `/order/${p.slug}` : `/shop/${p.slug}`} className="flex min-w-0 flex-1 items-center gap-4">
                <span className="h-16 w-14 shrink-0 overflow-hidden rounded-[var(--radius-sm)]"><ProductArt art={p.kind === "coffee" ? p.art : p.gallery[0]} /></span>
                <span className="min-w-0"><span className="block truncate text-[15px]">{l(p.name)}</span><span className="t-small t-num block text-ink-3">{formatMoney(p.price, locale)}</span></span>
              </Link>
              <button type="button" aria-label={t(`Remove ${l(p.name)}`, `Quitar ${l(p.name)}`)} className="grid h-11 w-11 place-items-center" onClick={() => s.toggleFavorite(p.id)}><Icon name="heart" size={20} filled /></button>
            </li>))}
          </ul>
        )}
      </Sheet>

      <Sheet open={view === "recipes"} onClose={close} title={t("Saved recipes", "Recetas guardadas")} tall>
        {!s.ritual && s.recipes.length === 0 ? <Empty icon="bookmark" title={t("Nothing saved yet.", "Aún no hay nada guardado.")} body={t("Customise a drink and save it as a recipe or your daily ritual.", "Personaliza una bebida y guárdala como receta o ritual diario.")} action={<Link href="/order" className="btn btn-secondary btn-sm">{t("Browse the menu", "Ver el menú")}</Link>} /> : (
          <ul className="border-t border-line">
            {s.ritual && <RecipeRow recipe={s.ritual} ritual onClose={close} />}
            {s.recipes.filter((r) => r.id !== s.ritual?.id).map((r) => <RecipeRow key={r.id} recipe={r} onClose={close} />)}
          </ul>
        )}
      </Sheet>

      <Sheet open={view === "personal"} onClose={close} title={t("Personal information", "Información personal")}><Personal user={user} onDone={close} /></Sheet>

      <Sheet open={view === "payment"} onClose={close} title={t("Payment methods", "Métodos de pago")}>
        <p className="mb-4 text-ink-2">{t("Choose what checkout selects by default.", "Elige el método predeterminado al pagar.")}</p>
        <div role="radiogroup" className="border-t border-line">
          {(["apple_pay", "google_pay", "card"] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={s.preferredPayment === m} onClick={() => { haptic(5); s.set({ preferredPayment: m }); }} className="flex min-h-[60px] w-full items-center justify-between border-b border-line text-left text-[15px]">
              {{ apple_pay: "Apple Pay", google_pay: "Google Pay", card: t("Credit or debit card", "Tarjeta de crédito o débito") }[m]}
              {s.preferredPayment === m && <Icon name="check" size={18} />}
            </button>
          ))}
        </div>
        <p className="t-small mt-4 text-ink-3">{t("Card details are entered at checkout and handled by our payment provider. They are never stored on this device or on our servers.", "Los datos de tu tarjeta se capturan al pagar y los maneja nuestro proveedor de pagos. Nunca se guardan en este dispositivo ni en nuestros servidores.")}</p>
      </Sheet>

      <Sheet open={view === "addresses"} onClose={close} title={t("Shipping addresses", "Direcciones de envío")} tall><Addresses /></Sheet>
      <Sheet open={view === "giftcards"} onClose={close} title={t("Gift cards", "Tarjetas de regalo")} tall><GiftCards /></Sheet>

      <Sheet open={view === "notifications"} onClose={close} title={t("Notifications", "Notificaciones")}>
        <div className="border-t border-line">
          {([["orderUpdates", t("Order updates", "Estado del pedido"), t("When your order is ready for pickup", "Cuando tu pedido esté listo")], ["offers", t("Member offers", "Ofertas para miembros"), t("Seasonal drinks and early access", "Bebidas de temporada y acceso anticipado")], ["journal", t("The Journal", "El Diario"), t("New stories, a few times a month", "Historias nuevas, pocas veces al mes")]] as const).map(([k, title, detail]) => (
            <div key={k} className="flex min-h-[68px] items-center justify-between gap-4 border-b border-line">
              <span><span className="block text-[15px]">{title}</span><span className="t-small block text-ink-3">{detail}</span></span>
              <Switch checked={s.notifications[k]} label={title} onChange={async (v) => {
                s.set({ notifications: { ...s.notifications, [k]: v } });
                if (v && k === "orderUpdates" && typeof Notification !== "undefined" && Notification.permission === "default") await Notification.requestPermission();
              }} />
            </div>
          ))}
        </div>
        <p className="t-small mt-4 text-ink-3">{t("Order updates appear while the app is open or installed on your home screen.", "Los avisos aparecen con la app abierta o instalada en tu pantalla de inicio.")}</p>
      </Sheet>

      <Sheet open={view === "language"} onClose={close} title={t("Language", "Idioma")}>
        <div role="radiogroup" className="border-t border-line">
          {([["en", "English"], ["es", "Español"]] as const).map(([id, label]) => (
            <button key={id} type="button" role="radio" aria-checked={locale === id} lang={id} onClick={() => { haptic(5); s.set({ locale: id }); }} className="flex min-h-[60px] w-full items-center justify-between border-b border-line text-left text-[15px]">{label}{locale === id && <Icon name="check" size={18} />}</button>
          ))}
        </div>
      </Sheet>

      <Sheet open={view === "appearance"} onClose={close} title={t("Appearance", "Apariencia")}>
        <div role="radiogroup" className="border-t border-line">
          {([["system", t("Automatic", "Automático"), "sliders"], ["light", t("Light", "Claro"), "sun"], ["dark", t("Dark", "Oscuro"), "moon"]] as const).map(([id, label, icon]) => (
            <button key={id} type="button" role="radio" aria-checked={s.theme === id} onClick={() => { haptic(5); s.set({ theme: id }); }} className="flex min-h-[60px] w-full items-center gap-4 border-b border-line text-left text-[15px]">
              <Icon name={icon} size={20} className="text-ink-2" /><span className="flex-1">{label}</span>{s.theme === id && <Icon name="check" size={18} />}
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={view === "support"} onClose={close} title={t("Customer support", "Atención al cliente")}>
        <p className="text-ink-2">{t("We answer every message, usually within the hour during opening times.", "Respondemos todos los mensajes, normalmente en menos de una hora en horario de tienda.")}</p>
        <div className="mt-5 border-t border-line">
          <a href="mailto:hola@atmosfera.cafe" className="flex min-h-[60px] items-center justify-between border-b border-line text-[15px]">{t("Email us", "Escríbenos")}<span className="t-small text-ink-3">hola@atmosfera.cafe</span></a>
          <a href={`tel:${store.phone.replace(/\s/g, "")}`} className="flex min-h-[60px] items-center justify-between border-b border-line text-[15px]">{t(`Call ${store.name}`, `Llamar a ${store.name}`)}<span className="t-small t-num text-ink-3">{store.phone}</span></a>
        </div>
        <dl className="mt-6 grid gap-5 text-[14px]">
          <div><dt>{t("My order is late or wrong", "Mi pedido tardó o llegó mal")}</dt><dd className="mt-1 text-ink-2">{t("Tell the bar when you arrive and we will remake it. Refunds go back to the original payment method.", "Avísanos en la barra y lo preparamos de nuevo. Los reembolsos regresan al método de pago original.")}</dd></div>
          <div><dt>{t("Can I change my pickup time?", "¿Puedo cambiar la hora de recogida?")}</dt><dd className="mt-1 text-ink-2">{t("We hold ready orders for 30 minutes. If you need longer, call the store.", "Guardamos los pedidos listos 30 minutos. Si necesitas más tiempo, llama a la tienda.")}</dd></div>
        </dl>
      </Sheet>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="mt-8 px-6"><h2 className="t-label mb-1 text-ink-3">{title}</h2><div className="divide-y divide-line border-b border-line">{children}</div></section>;
}

function OrdersView() {
  const { orders, error, reload } = useOrders();
  const { t, l, locale } = useT();
  const { toast } = useApp();
  const router = useRouter();
  if (error) return <ErrorState onRetry={reload} />;
  if (!orders) return <div className="grid h-40 place-items-center"><Spinner /></div>;
  if (orders.length === 0) return <Empty icon="receipt" title={t("No orders yet.", "Aún no hay pedidos.")} body={t("Your orders will appear here, ready to repeat.", "Tus pedidos aparecerán aquí, listos para repetir.")} action={<Link href="/order" className="btn btn-primary btn-sm">{t("Order ahead", "Ordenar")}</Link>} />;
  const status = (st: string) => ({ received: t("Received", "Recibido"), preparing: t("Preparing", "En preparación"), ready: t("Ready", "Listo"), completed: t("Completed", "Completado"), cancelled: t("Cancelled", "Cancelado"), refunded: t("Refunded", "Reembolsado") } as Record<string, string>)[st] ?? st;
  return (
    <ul className="border-t border-line">
      {orders.map((o) => (
        <li key={o.id} className="border-b border-line py-4">
          <Link href={`/orders/${o.id}`} className="flex items-start justify-between gap-4">
            <span className="min-w-0"><span className="block text-[15px]">{o.lines.map((x) => `${x.quantity}× ${l(x.name)}`).join(", ")}</span>
              <span className="t-small t-num mt-1 block text-ink-3">{o.number} · {new Date(o.createdAt).toLocaleDateString(locale === "es" ? "es-MX" : "en-US", { month: "short", day: "numeric" })} · {status(o.status)}</span></span>
            <span className="t-num text-[15px]">{formatMoney(o.totals.total, locale)}</span>
          </Link>
          {o.lines.some((x) => x.kind !== "giftcard") && <button type="button" className="t-label mt-1 flex min-h-11 items-center gap-2" onClick={() => { reorder(o); toast(t("Added — prices re-checked at the bag", "Agregado — precios revisados en la bolsa")); router.push("/bag"); }}><Icon name="repeat" size={16} />{t("Reorder", "Reordenar")}</button>}
        </li>
      ))}
    </ul>
  );
}

function RecipeRow({ recipe, ritual, onClose }: { recipe: SavedRecipe; ritual?: boolean; onClose: () => void }) {
  const summary = useCoffeeSummary(recipe.productId, recipe.selections);
  const { t, l, locale } = useT();
  const { toast } = useApp();
  const { addLine, setRitual, removeRecipe } = useStore.getState();
  if (!summary) return null;
  return (
    <li className="border-b border-line py-4">
      <div className="flex gap-4">
        <span className="h-16 w-14 shrink-0 overflow-hidden rounded-[var(--radius-sm)]"><ProductArt art={summary.product.art} /></span>
        <div className="min-w-0 flex-1">
          {ritual && <p className="t-label mb-1 text-ink-3">{t("Daily ritual", "Ritual diario")}</p>}
          <p className="text-[15px]">{l(summary.product.name)}</p>
          <p className="t-small text-ink-3">{summary.detail.join(" · ")}</p>
          <p className="t-small t-num mt-1 text-ink-2">{formatMoney(summary.price, locale)}</p>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-5">
        <button type="button" className="t-label min-h-11" disabled={!summary.product.available} onClick={() => { addLine({ lineId: uid(), kind: "coffee", productId: summary.product.id, selections: summary.selections, quantity: 1 }); toast(t("Added to your bag", "Agregado a tu bolsa")); onClose(); }}>{t("Add to bag", "Agregar")}</button>
        {!ritual && <button type="button" className="t-label min-h-11 text-ink-2" onClick={() => setRitual(recipe)}>{t("Make my ritual", "Hacer mi ritual")}</button>}
        <button type="button" className="t-label min-h-11 text-ink-2" onClick={() => (ritual ? setRitual(null) : removeRecipe(recipe.id))}>{t("Remove", "Quitar")}</button>
      </div>
    </li>
  );
}

function Personal({ user, onDone }: { user: User | null; onDone: () => void }) {
  const { t } = useT();
  const { setUser, toast } = useApp();
  const guest = useStore((s) => s.guest);
  const set = useStore((s) => s.set);
  const [form, setForm] = useState({ name: user?.name ?? guest.name, email: user?.email ?? guest.email, phone: guest.phone, birthday: user?.birthday ?? "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bind = (k: keyof typeof form) => ({ value: form[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value }) });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 2) { setError(t("Enter your name.", "Escribe tu nombre.")); return; }
    setBusy(true); setError(null);
    try {
      set({ guest: { name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim() } });
      if (user) setUser((await api<{ user: User }>("/api/me", { method: "PATCH", body: { name: form.name, birthday: form.birthday || undefined } })).user);
      toast(t("Saved", "Guardado")); onDone();
    } catch (err) { setError(err instanceof Error ? err.message : "Error"); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={save} className="grid gap-4" noValidate>
      <Field label={t("Name", "Nombre")}><input className="field" autoComplete="name" {...bind("name")} /></Field>
      <Field label={t("Email", "Correo")} hint={user ? t("Your sign-in email cannot be changed here.", "Tu correo de acceso no se puede cambiar aquí.") : undefined}><input className="field" type="email" autoComplete="email" readOnly={!!user} {...bind("email")} /></Field>
      <Field label={t("Phone", "Teléfono")}><input className="field" type="tel" autoComplete="tel" {...bind("phone")} /></Field>
      {user && <Field label={t("Birthday", "Cumpleaños")}><input className="field" type="date" autoComplete="bday" {...bind("birthday")} /></Field>}
      {error && <p role="alert" className="t-small text-critical">{error}</p>}
      <button type="submit" className="btn btn-primary mt-2" disabled={busy}>{busy ? <Spinner /> : t("Save", "Guardar")}</button>
    </form>
  );
}

function Addresses() {
  const { t } = useT();
  const addresses = useStore((s) => s.addresses);
  const set = useStore((s) => s.set);
  const empty: ShippingAddress = { name: "", line1: "", line2: "", city: "", region: "", postal: "", country: "MX" };
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState(false);
  const bind = (k: keyof ShippingAddress) => ({ value: form[k] ?? "", onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value }) });
  return (
    <div>
      {addresses.length === 0 && !adding && <Empty icon="truck" title={t("No addresses saved.", "No hay direcciones guardadas.")} body={t("Add one for faster checkout on shipped orders.", "Agrega una para pagar más rápido en pedidos con envío.")} />}
      <ul className="border-t border-line">{addresses.map((a, i) => (
        <li key={a.id} className="flex items-center gap-4 border-b border-line py-4">
          <div className="min-w-0 flex-1 text-[15px]">{i === 0 && <p className="t-label mb-1 text-ink-3">{t("Default", "Predeterminada")}</p>}<p>{a.line1}{a.line2 ? `, ${a.line2}` : ""}</p><p className="t-small text-ink-3">{[a.city, a.region, a.postal, a.country].filter(Boolean).join(", ")}</p></div>
          {i > 0 && <button type="button" className="t-label min-h-11 px-2 text-ink-2" onClick={() => set({ addresses: [a, ...addresses.filter((x) => x.id !== a.id)] })}>{t("Default", "Usar")}</button>}
          <button type="button" aria-label={t("Delete address", "Eliminar dirección")} className="grid h-11 w-11 place-items-center text-ink-3" onClick={() => set({ addresses: addresses.filter((x) => x.id !== a.id) })}><Icon name="trash" size={18} /></button>
        </li>))}
      </ul>
      {adding ? (
        <form className="mt-5 grid gap-4" noValidate onSubmit={(e) => { e.preventDefault(); if (!form.line1.trim() || !form.city.trim() || !form.postal.trim()) { setError(true); return; } set({ addresses: [...addresses, { ...form, id: uid() }] }); setForm(empty); setAdding(false); setError(false); }}>
          <Field label={t("Street address", "Dirección")}><input className="field" autoComplete="address-line1" {...bind("line1")} /></Field>
          <Field label={t("Apartment, suite (optional)", "Interior (opcional)")}><input className="field" autoComplete="address-line2" {...bind("line2")} /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label={t("City", "Ciudad")}><input className="field" autoComplete="address-level2" {...bind("city")} /></Field><Field label={t("State", "Estado")}><input className="field" autoComplete="address-level1" {...bind("region")} /></Field></div>
          <div className="grid grid-cols-2 gap-3"><Field label={t("Postal code", "Código postal")}><input className="field" autoComplete="postal-code" {...bind("postal")} /></Field><Field label={t("Country", "País")}><input className="field" autoComplete="country" {...bind("country")} /></Field></div>
          {error && <p role="alert" className="t-small text-critical">{t("Street, city and postal code are required.", "Calle, ciudad y código postal son obligatorios.")}</p>}
          <div className="flex gap-3"><button type="button" className="btn btn-secondary flex-1" onClick={() => setAdding(false)}>{t("Cancel", "Cancelar")}</button><button type="submit" className="btn btn-primary flex-1">{t("Save", "Guardar")}</button></div>
        </form>
      ) : <button type="button" className="btn btn-secondary mt-5 w-full" onClick={() => setAdding(true)}><Icon name="plus" size={16} />{t("Add address", "Agregar dirección")}</button>}
    </div>
  );
}

function GiftCards() {
  const { t, locale } = useT();
  const { user } = useData();
  const [cards, setCards] = useState<{ code: string; balance: number; initial: number; recipientName: string }[] | null>(null);
  const [code, setCode] = useState("");
  const [result, setResult] = useState<{ code: string; balance: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api<{ cards: typeof cards }>("/api/giftcards").then((d) => setCards(d.cards ?? [])).catch(() => setCards([])); }, []);
  const check = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError(null); setResult(null);
    try { setResult((await api<{ card: { code: string; balance: number } }>(`/api/giftcards?code=${encodeURIComponent(code.trim())}`)).card); }
    catch { setError(t("We could not find that gift card.", "No encontramos esa tarjeta.")); } finally { setBusy(false); }
  };
  return (
    <div>
      <Link href="/gift" className="btn btn-primary w-full">{t("Send a gift card", "Enviar una tarjeta de regalo")}</Link>
      <form onSubmit={check} className="mt-8">
        <p className="t-label mb-3 text-ink-3">{t("Check a balance", "Consultar saldo")}</p>
        <div className="flex gap-2"><label className="flex-1"><span className="sr-only">{t("Gift card code", "Código de tarjeta")}</span><input className="field uppercase placeholder:normal-case" value={code} onChange={(e) => setCode(e.target.value)} placeholder="ATMO-XXXX-XXXX" autoComplete="off" /></label><button type="submit" className="btn btn-secondary" disabled={!code.trim() || busy}>{busy ? <Spinner /> : t("Check", "Consultar")}</button></div>
        {result && <p role="status" className="mt-3 text-[15px]">{result.code} · <span className="t-num">{formatMoney(result.balance, locale)}</span></p>}
        {error && <p role="alert" className="t-small mt-3 text-critical">{error}</p>}
      </form>
      {user && (
        <div className="mt-8">
          <p className="t-label mb-1 text-ink-3">{t("Your cards", "Tus tarjetas")}</p>
          {!cards ? <div className="grid h-20 place-items-center"><Spinner /></div> : cards.length === 0 ? <p className="border-t border-line py-4 text-ink-2">{t("Cards you send or receive appear here.", "Las tarjetas que envíes o recibas aparecerán aquí.")}</p> : (
            <ul className="border-t border-line">{cards.map((c) => <li key={c.code} className="flex items-center justify-between border-b border-line py-4"><span><span className="t-num block text-[15px]">{c.code}</span><span className="t-small block text-ink-3">{c.recipientName}</span></span><span className="t-num text-[15px]">{formatMoney(c.balance, locale)}</span></li>)}</ul>
          )}
        </div>
      )}
    </div>
  );
}
