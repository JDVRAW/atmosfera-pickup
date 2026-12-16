"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ProductArt } from "@/components/art";
import { Empty, ImageReveal, TopBar } from "@/components/ui";
import { useT } from "@/lib/client/app";
import { JOURNAL } from "@/lib/config/brand";

export default function JournalEntryPage() {
  const { slug } = useParams<{ slug: string }>();
  const { t, l, locale } = useT();
  const entry = JOURNAL.find((j) => j.slug === slug);
  if (!entry) return (<><TopBar back="/journal" /><Empty icon="book" title={t("This story has moved.", "Esta historia se movió.")} action={<Link href="/journal" className="btn btn-secondary btn-sm">{t("The Journal", "El Diario")}</Link>} /></>);
  const next = JOURNAL[(JOURNAL.indexOf(entry) + 1) % JOURNAL.length];
  return (
    <article>
      <TopBar back="/journal" title={l(entry.category)} eyebrow />
      <ImageReveal><ProductArt art={entry.art} ratio="4/5" priority /></ImageReveal>
      <div className="px-6 pt-6">
        <p className="t-label text-ink-3">{new Date(entry.date + "T12:00:00").toLocaleDateString(locale === "es" ? "es-MX" : "en-US", { year: "numeric", month: "long", day: "numeric" })} · {entry.readMinutes} {t("min read", "min de lectura")}</p>
        <h1 className="t-display mt-4">{l(entry.title)}</h1>
        <p className="mt-6 font-serif text-[22px] leading-snug text-ink-2">{l(entry.excerpt)}</p>
        <div className="mt-8 grid gap-5 text-[16px] leading-relaxed">{entry.body.map((p) => <p key={p.en}>{l(p)}</p>)}</div>
      </div>
      <Link href={`/journal/${next.slug}`} className="mx-6 mt-12 block border-y border-line py-6">
        <p className="t-label text-ink-3">{t("Next", "Siguiente")}</p>
        <p className="t-heading mt-2">{l(next.title)}</p>
      </Link>
    </article>
  );
}
