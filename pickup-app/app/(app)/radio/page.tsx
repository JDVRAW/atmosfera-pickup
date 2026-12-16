"use client";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/ui";
import { useT } from "@/lib/client/app";
import { RADIO } from "@/lib/config/brand";

/** ATMOSFÉRA Radio — curated playlists that open in the listener's own music app. Nothing plays here, ever. */
export default function RadioPage() {
  const { t, l } = useT();
  return (
    <div>
      <TopBar back="/" title="Radio" eyebrow />
      <div className="px-6 pt-4">
        <p className="t-label text-ink-3">ATMOSFÉRA Radio</p>
        <h1 className="t-display mt-3">{t("The sound of the room.", "El sonido del lugar.")}</h1>
        <p className="mt-5 text-ink-2">{t("What plays in the shop, hour by hour. Open a playlist in your own music app whenever you want the atmosphere with you.", "Lo que suena en la tienda, hora por hora. Abre una lista en tu app de música cuando quieras llevarte la atmósfera.")}</p>
      </div>
      <ol className="mt-10 px-6">
        {RADIO.map((p, i) => (
          <li key={p.id} className="hairline py-6 last:border-b last:border-line">
            <div className="flex items-baseline justify-between"><p className="t-label t-num text-ink-3">0{i + 1}</p><p className="t-small t-num text-ink-3">{p.duration}</p></div>
            <h2 className="t-title mt-3">{l(p.title)}</h2>
            <p className="mt-2 text-ink-2">{l(p.description)}</p>
            <div className="mt-5 flex gap-3">
              <a href={p.spotify} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm flex-1" aria-label={t(`Open ${l(p.title)} in Spotify`, `Abrir ${l(p.title)} en Spotify`)}>Spotify<Icon name="external" size={14} /></a>
              <a href={p.apple} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm flex-1" aria-label={t(`Open ${l(p.title)} in Apple Music`, `Abrir ${l(p.title)} en Apple Music`)}>Apple Music<Icon name="external" size={14} /></a>
            </div>
          </li>
        ))}
      </ol>
      <p className="t-small mt-6 px-6 text-ink-3">{t("Playlists open in a new window. Audio never plays automatically.", "Las listas se abren en otra ventana. El audio nunca se reproduce solo.")}</p>
    </div>
  );
}
