"use client";
import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { MerchCard, Rail, RailItem } from "@/components/product";
import { QR } from "@/components/qr";
import { Reveal, Sheet } from "@/components/ui";
import { useData, useT } from "@/lib/client/app";
import { tierProgress } from "@/lib/rewards";

export default function RewardsPage() {
  const { user, tiers, rewards, catalog, settings } = useData();
  const { t, l, locale } = useT();
  const [qr, setQr] = useState(false);
  const progress = tierProgress(tiers, user?.lifetimePoints ?? 0);
  const sortedRewards = [...rewards].sort((a, b) => a.points - b.points);
  const nextReward = sortedRewards.find((r) => r.points > (user?.points ?? 0));
  const exclusive = catalog.merch.filter((p) => p.membersOnly || p.limited);
  const birthday = user?.birthday ? new Date(user.birthday + "T12:00:00").toLocaleDateString(locale === "es" ? "es-MX" : "en-US", { month: "long", day: "numeric" }) : null;

  return (
    <div>
      <div className="safe-t flex h-16 items-center px-6"><h1 className="t-title">ATMOSFÉRA Club</h1></div>

      {/* Membership card */}
      <Reveal className="px-6">
        <div className="relative flex aspect-[1.586] flex-col justify-between overflow-hidden rounded-[var(--radius-lg)] bg-graphite p-6 text-bone shadow-[var(--shadow-lift)] dark:border dark:border-line">
          <div className="flex items-start justify-between">
            <Logo size={44} tone="hueso" />
            <p className="t-label text-bone/70">{user ? l(progress.current.name) : t("Membership", "Membresía")}</p>
          </div>
          <div className="flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="t-heading truncate">{user?.name ?? t("Your name here", "Tu nombre aquí")}</p>
              <p className="t-num mt-1 text-[13px] tracking-[0.18em] text-bone/70">{user?.memberNumber ?? "ATM •••• ••••"}</p>
            </div>
            {user && <div className="text-right"><p className="t-title t-num leading-none">{user.points.toLocaleString()}</p><p className="t-label mt-1 text-bone/70">{t("points", "puntos")}</p></div>}
          </div>
        </div>
      </Reveal>

      {!user ? (
        <div className="px-6 pt-8">
          <h2 className="t-heading">{t("A quieter kind of loyalty.", "Una lealtad más discreta.")}</h2>
          <p className="mt-3 text-ink-2">{t(`Earn ${settings.pointsPerDollar} points for every dollar. Redeem them for drinks, pastries and beans. No punch cards, no noise.`, `Gana ${settings.pointsPerDollar} puntos por cada dólar. Canjéalos por bebidas, pan y café. Sin tarjetas de sellos, sin ruido.`)}</p>
          <div className="mt-6 flex gap-3">
            <Link href="/signin?mode=join&next=/rewards" className="btn btn-primary flex-1">{t("Join the Club", "Únete al Club")}</Link>
            <Link href="/signin?next=/rewards" className="btn btn-secondary flex-1">{t("Sign in", "Iniciar sesión")}</Link>
          </div>
        </div>
      ) : (
        <div className="px-6 pt-6">
          <button type="button" className="btn btn-secondary w-full" onClick={() => setQr(true)}><Icon name="club" size={18} />{t("Show member code", "Mostrar código de miembro")}</button>

          <div className="mt-8 grid grid-cols-2 gap-6 border-y border-line py-6">
            <div>
              <p className="t-label text-ink-3">{t("Next reward", "Próxima recompensa")}</p>
              {nextReward ? (<>
                <p className="mt-2 text-[15px]">{l(nextReward.name)}</p>
                <Bar ratio={user.points / nextReward.points} label={t("Progress to next reward", "Progreso a la próxima recompensa")} />
                <p className="t-small t-num mt-2 text-ink-3">{(nextReward.points - user.points).toLocaleString()} {t("points to go", "puntos más")}</p>
              </>) : <p className="mt-2 text-[15px]">{t("Every reward is unlocked.", "Todas las recompensas están disponibles.")}</p>}
            </div>
            <div>
              <p className="t-label text-ink-3">{t("Next tier", "Próximo nivel")}</p>
              {progress.next ? (<>
                <p className="mt-2 text-[15px]">{l(progress.next.name)}</p>
                <Bar ratio={progress.ratio} label={t("Progress to next tier", "Progreso al próximo nivel")} />
                <p className="t-small t-num mt-2 text-ink-3">{progress.remaining.toLocaleString()} {t("points to go", "puntos más")}</p>
              </>) : <p className="mt-2 text-[15px]">{t("You are at the highest tier.", "Estás en el nivel más alto.")}</p>}
            </div>
          </div>
        </div>
      )}

      <section className="mt-10 px-6" aria-labelledby="rw-title">
        <h2 id="rw-title" className="t-heading">{t("Available rewards", "Recompensas disponibles")}</h2>
        <ul className="mt-4 border-t border-line">
          {sortedRewards.map((r) => {
            const unlocked = !!user && user.points >= r.points;
            return (
              <li key={r.id} className="flex min-h-[72px] items-center gap-4 border-b border-line py-3">
                <div className="flex-1"><p className={`text-[15px] ${unlocked || !user ? "" : "text-ink-2"}`}>{l(r.name)}</p><p className="t-small text-ink-3">{l(r.description)}</p></div>
                <div className="text-right"><p className="t-num text-[14px]">{r.points.toLocaleString()}</p><p className="t-label mt-1 text-ink-3">{unlocked ? t("Unlocked", "Disponible") : t("points", "puntos")}</p></div>
              </li>
            );
          })}
        </ul>
        {user && <p className="t-small mt-3 text-ink-3">{t("Redeem unlocked rewards at checkout.", "Canjea tus recompensas al pagar.")}</p>}
      </section>

      <section className="mt-12 px-6" aria-labelledby="tiers-title">
        <h2 id="tiers-title" className="t-heading">{t("Membership", "Membresía")}</h2>
        <ol className="mt-4">
          {[...tiers].sort((a, b) => a.threshold - b.threshold).map((tier, i) => {
            const mine = user && progress.current.id === tier.id;
            return (
              <li key={tier.id} className="hairline py-5 last:border-b last:border-line">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-[17px]"><span className="t-label t-num mr-3 text-ink-3">0{i + 1}</span>{l(tier.name)}</h3>
                  <span className="t-label text-ink-3">{mine ? t("Your tier", "Tu nivel") : tier.threshold === 0 ? t("On joining", "Al unirte") : `${tier.threshold.toLocaleString()} ${t("points", "puntos")}`}</span>
                </div>
                <ul className="mt-3 grid gap-1.5 text-[14px] text-ink-2">{tier.perks.map((p) => <li key={p.en} className="flex gap-3"><span aria-hidden="true" className="text-ink-3">—</span>{l(p)}</li>)}</ul>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="mt-12 px-6">
        <div className="grid gap-px overflow-hidden rounded-[var(--radius-md)] bg-line">
          <div className="bg-surface p-5">
            <p className="t-label text-ink-3">{t("Birthday", "Cumpleaños")}</p>
            <p className="mt-2 text-[15px]">{t("A drink on us, any size, during your birthday week.", "Una bebida de cortesía, cualquier tamaño, en la semana de tu cumpleaños.")}</p>
            <p className="t-small mt-2 text-ink-3">{birthday ? t(`Yours is ${birthday}.`, `El tuyo es el ${birthday}.`) : user ? <Link href="/profile?view=personal" className="underline underline-offset-4">{t("Add your birthday", "Agrega tu cumpleaños")}</Link> : t("Add your birthday when you join.", "Agrega tu cumpleaños al unirte.")}</p>
          </div>
          <div className="bg-surface p-5">
            <p className="t-label text-ink-3">{t("This season", "Esta temporada")}</p>
            <p className="mt-2 text-[15px]">{t("Honey Cinnamon Latte and Strawberry Matcha are back for the season.", "El Latte de Miel y Canela y el Matcha de Fresa regresan esta temporada.")}</p>
            <p className="t-small mt-2 text-ink-3">{t("Code RITUAL10 takes 10% off your next order.", "El código RITUAL10 da 10% en tu próximo pedido.")}</p>
          </div>
        </div>
      </section>

      {exclusive.length > 0 && (
        <section className="mt-12">
          <div className="mb-5 px-6"><p className="t-label mb-2 text-ink-3">{t("Inner Circle & Black", "Inner Circle y Black")}</p><h2 className="t-heading">{t("Exclusive access", "Acceso exclusivo")}</h2></div>
          <Rail label={t("Exclusive merchandise", "Mercancía exclusiva")}>{exclusive.map((p) => <RailItem key={p.id} wide><MerchCard product={p} /></RailItem>)}</Rail>
        </section>
      )}

      <div className="mt-10 px-6">
        <Link href="/gift" className="flex min-h-[68px] items-center gap-4 border-y border-line">
          <Icon name="gift" size={20} className="text-ink-2" />
          <span className="flex-1"><span className="block text-[15px]">{t("Gift cards", "Tarjetas de regalo")}</span><span className="t-small block text-ink-3">{t("Send coffee credit to a friend", "Envía crédito de café a alguien")}</span></span>
          <Icon name="chevronRight" size={16} className="text-ink-3" />
        </Link>
      </div>

      <Sheet open={qr} onClose={() => setQr(false)} title={t("Member code", "Código de miembro")}>
        {user && (
          <div className="flex flex-col items-center pb-4 text-center">
            <QR value={`ATMOSFERA:MEMBER:${user.memberNumber.replace(/\s/g, "")}`} size={220} label={t("Membership QR code", "Código QR de membresía")} />
            <p className="t-num mt-5 text-[15px] tracking-[0.18em]">{user.memberNumber}</p>
            <p className="t-small mt-2 max-w-[260px] text-ink-3">{t("Scan at the register to earn points on in-store orders.", "Escanéalo en caja para ganar puntos en tus compras en tienda.")}</p>
          </div>
        )}
      </Sheet>
    </div>
  );
}

function Bar({ ratio, label }: { ratio: number; label: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, ratio)) * 100);
  return <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="mt-3 h-px w-full bg-line-strong"><div className="h-[3px] -translate-y-px bg-ink transition-[width] duration-500" style={{ width: `${pct}%` }} /></div>;
}
