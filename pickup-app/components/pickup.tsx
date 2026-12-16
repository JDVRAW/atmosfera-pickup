"use client";
import Link from "next/link";
import { Icon } from "./icons";
import { useSelectedStore, useT } from "@/lib/client/app";
import { formatTime } from "@/lib/pickup";

/** One-line pickup context: store, open state, estimated ready time. */
export function PickupLine({ className = "" }: { className?: string }) {
  const store = useSelectedStore();
  const { t, locale } = useT();
  const s = store.status;
  const state = !store.acceptingOrders
    ? t("Not taking orders", "Sin pedidos por ahora")
    : s.open
      ? t(`Open until ${formatTime(s.closesAt!, locale)}`, `Abierto hasta ${formatTime(s.closesAt!, locale)}`)
      : s.opensAt ? t(`Closed · Opens ${formatTime(s.opensAt, locale)}`, `Cerrado · Abre ${formatTime(s.opensAt, locale)}`) : t("Closed", "Cerrado");
  return (
    <Link href="/pickup" className={`flex min-h-11 items-center gap-3 ${className}`} aria-label={t(`Pickup at ${store.name}. ${state}. Change`, `Recoger en ${store.name}. ${state}. Cambiar`)}>
      <Icon name="pin" size={18} className="shrink-0 text-ink-2" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px]">{store.name}</span>
        <span className="t-small flex items-center gap-2 text-ink-3">
          <span className={`inline-block h-1.5 w-1.5 rounded-full ${s.open && store.acceptingOrders ? "bg-positive" : "bg-ink-3"}`} />
          {state}
          {s.open && store.acceptingOrders && <span>· {t(`Ready in ~${store.basePrepMinutes + 3} min`, `Listo en ~${store.basePrepMinutes + 3} min`)}</span>}
        </span>
      </span>
      <Icon name="chevronRight" size={16} className="shrink-0 text-ink-3" />
    </Link>
  );
}
