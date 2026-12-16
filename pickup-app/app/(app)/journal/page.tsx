"use client";
import Link from "next/link";
import { ProductArt } from "@/components/art";
import { ImageReveal, TopBar } from "@/components/ui";
import { useT } from "@/lib/client/app";
import { JOURNAL } from "@/lib/config/brand";

export default function JournalPage() {
  const { t, l, locale } = useT();
  const [lead, ...rest] = JOURNAL;
  const date = (d: string) => new Date(d + "T12:00:00").toLocaleDateString(locale === "es" ? "es-MX" : "en-US", { month: "long", day: "numeric" });
  return (
    <div>
      <TopBar back="/" title={t("The Journal", "El Diario")} />
      <Link href={`/journal/${lead.slug}`} className="block">
        <ImageReveal><ProductArt art={lead.art} ratio="4/5" priority /></ImageReveal>
        <div className="px-6 pt-5">
          <p className="t-label text-ink-3">{l(lead.category)} · {date(lead.date)}</p>
          <h2 className="t-title mt-3">{l(lead.title)}</h2>
          <p className="mt-3 text-ink-2">{l(lead.excerpt)}</p>
        </div>
      </Link>
      <ul className="mt-10 px-6">
        {rest.map((j) => (
          <li key={j.slug} className="hairline last:border-b last:border-line">
            <Link href={`/journal/${j.slug}`} className="flex gap-5 py-5">
              <div className="min-w-0 flex-1">
                <p className="t-label text-ink-3">{l(j.category)}</p>
                <h3 className="t-heading mt-2">{l(j.title)}</h3>
                <p className="t-small mt-2 line-clamp-2 text-ink-2">{l(j.excerpt)}</p>
                <p className="t-small mt-3 text-ink-3">{j.readMinutes} {t("min read", "min de lectura")}</p>
              </div>
              <div className="h-28 w-24 shrink-0 overflow-hidden rounded-[var(--radius-sm)]"><ProductArt art={j.art} /></div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
