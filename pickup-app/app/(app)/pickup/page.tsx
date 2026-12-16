"use client";
/* eslint-disable @next/next/no-img-element */
import { Fragment, useState } from "react";
import { Icon } from "@/components/icons";
import { ErrorState, Spinner, TopBar } from "@/components/ui";
import { haptic } from "@/lib/client/api";
import { useData, useSelectedStore, useT } from "@/lib/client/app";
import { useQuote } from "@/lib/client/quote";
import { useStore } from "@/lib/client/store";
import { formatTime } from "@/lib/pickup";
import type { Store } from "@/lib/types";

const DAYS = { en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], es: ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"] };

export default function PickupPage() {
  const { stores } = useData();
  const store = useSelectedStore();
  const { t, locale } = useT();
  const pickup = useStore((s) => s.pickup);
  const set = useStore((s) => s.set);
  const { quote, error, loading, reload } = useQuote();
  const [hoursOpen, setHoursOpen] = useState(false);
  const today = new Date().getDay();

  const slots = quote?.slots ?? [];
  const first = slots.find((s) => s.available);
  const eta = first ? Math.max(1, Math.round((new Date(first.at).getTime() - Date.now()) / 60000)) : null;

  return (
    <div>
      <TopBar back title={t("Pickup", "Recoger")} />
      <StoreMap stores={stores} selected={store.id} onSelect={(id) => set({ storeId: id, pickup: { asap: true } })} />

      <section className="px-6 pt-6" aria-labelledby="stores-title">
        <h2 id="stores-title" className="t-label mb-2 text-ink-3">{t("Choose a store", "Elige una tienda")}</h2>
        <div role="radiogroup" aria-labelledby="stores-title">
          {stores.map((s) => {
            const on = s.id === store.id;
            return (
              <button key={s.id} type="button" role="radio" aria-checked={on} onClick={() => { haptic(5); set({ storeId: s.id, pickup: { asap: true } }); }}
                className="hairline flex min-h-[76px] w-full items-center gap-4 py-3 text-left last:border-b last:border-line">
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-colors duration-200 ${on ? "border-inverse bg-inverse text-on-inverse" : "border-line-strong"}`}>{on && <Icon name="check" size={14} />}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px]">{s.name}</span>
                  <span className="t-small block truncate text-ink-3">{s.address}, {s.city}</span>
                  <span className="t-small mt-0.5 flex items-center gap-2 text-ink-2">
                    <span className={`inline-block h-1.5 w-1.5 rounded-full ${s.status.open && s.acceptingOrders ? "bg-positive" : "bg-ink-3"}`} />
                    {!s.acceptingOrders ? t("Not taking orders", "Sin pedidos por ahora") : s.status.open ? t(`Open until ${formatTime(s.status.closesAt!, locale)}`, `Abierto hasta ${formatTime(s.status.closesAt!, locale)}`) : s.status.opensAt ? t(`Opens ${formatTime(s.status.opensAt, locale)}`, `Abre ${formatTime(s.status.opensAt, locale)}`) : t("Closed", "Cerrado")}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <button type="button" aria-expanded={hoursOpen} onClick={() => setHoursOpen((v) => !v)} className="flex min-h-[56px] w-full items-center justify-between">
          <span className="flex items-center gap-3 text-[15px]"><Icon name="clock" size={18} className="text-ink-2" />{t(`${store.name} hours`, `Horario de ${store.name}`)}</span>
          <Icon name="chevronDown" size={16} className={`text-ink-3 transition-transform duration-200 ${hoursOpen ? "rotate-180" : ""}`} />
        </button>
        {hoursOpen && (
          <dl className="mb-2 border-t border-line pt-3">
            {store.hours.map((h) => (
              <div key={h.day} className={`flex justify-between py-1.5 text-[14px] ${h.day === today ? "" : "text-ink-2"}`}>
                <dt>{DAYS[locale][h.day]}</dt>
                <dd className="t-num">{h.closed ? t("Closed", "Cerrado") : `${formatTime(h.open, locale)} – ${formatTime(h.close, locale)}`}</dd>
              </div>
            ))}
          </dl>
        )}
        <a href={`https://www.google.com/maps/search/?api=1&query=${store.lat},${store.lng}`} target="_blank" rel="noreferrer" className="hairline flex min-h-[56px] items-center justify-between border-b border-line text-[15px]">
          <span className="flex items-center gap-3"><Icon name="pin" size={18} className="text-ink-2" />{t("Get directions", "Cómo llegar")}</span>
          <Icon name="external" size={16} className="text-ink-3" />
        </a>
      </section>

      <section className="px-6 pt-10" aria-labelledby="time-title">
        <h2 id="time-title" className="t-heading">{t("When?", "¿Cuándo?")}</h2>
        {error ? <ErrorState message={error} onRetry={reload} /> : !quote ? (
          <div className="grid h-32 place-items-center"><Spinner /></div>
        ) : (
          <>
            <p className="mt-2 flex items-center gap-2 text-ink-2"><Icon name="clock" size={16} />{t(`Estimated preparation: ${quote.prepMinutes} min`, `Preparación estimada: ${quote.prepMinutes} min`)}{loading && <Spinner size={12} />}</p>
            <div role="radiogroup" aria-labelledby="time-title" className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" role="radio" aria-checked={pickup.asap} disabled={!first} onClick={() => { haptic(5); set({ pickup: { asap: true } }); }}
                className={`min-h-[72px] rounded-[var(--radius-sm)] border px-4 text-left transition-colors duration-200 disabled:opacity-40 ${pickup.asap ? "border-inverse bg-inverse text-on-inverse" : "border-line"}`}>
                <span className="t-label block opacity-70">{t("As soon as possible", "Lo antes posible")}</span>
                <span className="t-num mt-1 block text-[17px]">{first ? (eta! <= 60 ? `~${eta} min` : `${first.dayOffset > 0 ? t("Tomorrow ", "Mañana ") : ""}${formatTime(first.label, locale)}`) : "—"}</span>
              </button>
              <button type="button" role="radio" aria-checked={!pickup.asap} disabled={!first} onClick={() => { haptic(5); set({ pickup: { asap: false, at: pickup.at ?? first?.at } }); }}
                className={`min-h-[72px] rounded-[var(--radius-sm)] border px-4 text-left transition-colors duration-200 disabled:opacity-40 ${!pickup.asap ? "border-inverse bg-inverse text-on-inverse" : "border-line"}`}>
                <span className="t-label block opacity-70">{t("Schedule", "Programar")}</span>
                <span className="t-num mt-1 block text-[17px]">{!pickup.asap && pickup.at ? formatTime(slots.find((s) => s.at === pickup.at)?.label ?? first?.label ?? "", locale) : t("Pick a time", "Elige hora")}</span>
              </button>
            </div>

            {!first && <p role="status" className="mt-5 rounded-[var(--radius-sm)] bg-surface px-4 py-4 text-[14px]">{store.acceptingOrders ? t("No pickup times are open in the next few hours. Try another store.", "No hay horarios disponibles en las próximas horas. Prueba otra tienda.") : t("This store has paused online orders.", "Esta tienda pausó los pedidos en línea.")}</p>}

            {!pickup.asap && first && (
              <div className="mt-5">
                <p className="t-label mb-3 text-ink-3">{t("Available times", "Horarios disponibles")}</p>
                <div role="radiogroup" aria-label={t("Pickup time", "Hora de recogida")} className="grid grid-cols-4 gap-2">
                  {slots.map((s, i) => {
                    const on = pickup.at === s.at;
                    const newDay = s.dayOffset > 0 && (i === 0 || slots[i - 1].dayOffset !== s.dayOffset);
                    return (
                      <Fragment key={s.at}>
                      {newDay && <p className="t-label col-span-4 mt-3 text-ink-3">{t("Tomorrow", "Mañana")}</p>}
                      <button type="button" role="radio" aria-checked={on} disabled={!s.available} onClick={() => { haptic(5); set({ pickup: { asap: false, at: s.at } }); }}
                        aria-label={`${s.dayOffset > 0 ? t("Tomorrow ", "Mañana ") : ""}${formatTime(s.label, locale)}${s.available ? "" : t(", full", ", lleno")}`}
                        className={`t-num min-h-11 rounded-[var(--radius-sm)] border text-[14px] transition-colors duration-200 disabled:text-ink-3 disabled:line-through disabled:opacity-50 ${on ? "border-inverse bg-inverse text-on-inverse" : "border-line"}`}>
                        {formatTime(s.label, locale)}
                      </button>
                      </Fragment>
                    );
                  })}
                </div>
                <p className="t-small mt-3 text-ink-3">{t("Times shown in the store's local time. Crossed-out times are at capacity.", "Horarios en la hora local de la tienda. Los tachados están llenos.")}</p>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

/** Map of stores. Uses Mapbox when a token is configured; otherwise a quiet schematic drawn from the coordinates. */
function StoreMap({ stores, selected, onSelect }: { stores: Store[]; selected: string; onSelect: (id: string) => void }) {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const { t } = useT();
  const sel = stores.find((s) => s.id === selected) ?? stores[0];
  if (token) {
    const pins = stores.map((s) => `pin-s+${s.id === selected ? "1F2321" : "958B7F"}(${s.lng},${s.lat})`).join(",");
    return <img className="h-56 w-full object-cover" alt={t(`Map showing ${sel.name}`, `Mapa de ${sel.name}`)} src={`https://api.mapbox.com/styles/v1/mapbox/light-v11/static/${pins}/${sel.lng},${sel.lat},13/520x224@2x?access_token=${token}`} />;
  }
  const lats = stores.map((s) => s.lat), lngs = stores.map((s) => s.lng);
  const pad = 0.012;
  const minLat = Math.min(...lats) - pad, maxLat = Math.max(...lats) + pad, minLng = Math.min(...lngs) - pad, maxLng = Math.max(...lngs) + pad;
  const x = (lng: number) => ((lng - minLng) / (maxLng - minLng)) * 520;
  const y = (lat: number) => (1 - (lat - minLat) / (maxLat - minLat)) * 224;
  return (
    <div className="relative h-56 w-full overflow-hidden bg-sunken">
      <svg viewBox="0 0 520 224" className="h-full w-full" preserveAspectRatio="xMidYMid slice" role="img" aria-label={t(`Map of stores. ${sel.name} selected.`, `Mapa de tiendas. ${sel.name} seleccionada.`)}>
        <g stroke="var(--line-strong)" strokeWidth="1" opacity="0.6">
          {Array.from({ length: 12 }, (_, i) => <line key={`v${i}`} x1={i * 52 - 30} y1="-10" x2={i * 52 + 60} y2="240" />)}
          {Array.from({ length: 8 }, (_, i) => <line key={`h${i}`} x1="-10" y1={i * 36 + 20} x2="540" y2={i * 36 - 14} />)}
        </g>
        <path d="M-10 150 C120 110 220 190 330 140 S470 60 540 90" fill="none" stroke="var(--bg)" strokeWidth="14" />
        <path d="M60 -10 C90 70 170 90 190 240" fill="none" stroke="var(--bg)" strokeWidth="9" />
        <rect x="350" y="150" width="90" height="52" rx="4" fill="var(--positive)" opacity="0.16" />
        <rect x="90" y="30" width="60" height="40" rx="4" fill="var(--positive)" opacity="0.16" />
      </svg>
      {stores.map((s) => {
        const on = s.id === selected;
        return (
          <button key={s.id} type="button" onClick={() => onSelect(s.id)} aria-label={s.name} aria-pressed={on}
            className="absolute grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center" style={{ left: `${(x(s.lng) / 520) * 100}%`, top: `${(y(s.lat) / 224) * 100}%` }}>
            <span className={`block rounded-full border-2 border-bg transition-all duration-200 ${on ? "h-5 w-5 bg-ink" : "h-3 w-3 bg-ink-3"}`} />
            {on && <span className="t-label absolute top-full whitespace-nowrap bg-bg px-2 py-1">{s.name}</span>}
          </button>
        );
      })}
    </div>
  );
}
