"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ProductArt } from "@/components/art";
import { Icon, ICON_NAMES } from "@/components/icons";
import { Logo } from "@/components/logo";
import { Chip, Field, Sheet, Spinner, Stepper, Switch } from "@/components/ui";
import { useStore } from "@/lib/client/store";

/**
 * Living design system. Everything on this page is rendered from the same tokens
 * and components the app ships, so it can never drift from the product.
 */
const BRAND = [
  { name: "Graphite", hex: "#1F2321", note: "From the official logomark" },
  { name: "Bone", hex: "#F3F2EC", note: "From the official logomark" },
  { name: "Warm White", hex: "#FAF9F6", note: "Raised surfaces" },
  { name: "Soft Black", hex: "#111111", note: "Dark canvas" },
  { name: "Stone", hex: "#B8B3AA", note: "Secondary text on dark" },
  { name: "Muted Taupe", hex: "#958B7F", note: "Tertiary text on dark" },
];
const SEMANTIC = ["bg", "surface", "sunken", "ink", "ink-2", "ink-3", "line-strong", "inverse", "positive", "critical"];
const TYPE: [string, string, string][] = [
  ["t-display", "Your daily ritual.", "Instrument Serif · 40–56 / 0.98"],
  ["t-title", "Made with intention.", "Instrument Serif · 32 / 1.05"],
  ["t-heading", "Seasonal selections", "Instrument Serif · 24 / 1.12"],
  ["t-subhead", "Iced Spanish Latte", "Inter 450 · 17 / 1.3"],
  ["t-body", "Double ristretto over condensed milk. Rich, round, unhurried.", "Inter 400 · 15 / 1.5"],
  ["t-small", "16 oz / Oat milk / Double shot", "Inter 400 · 13 / 1.45"],
  ["t-label", "Order ahead", "Inter 500 · 11 · +0.14em · uppercase"],
];
const SPACE = [4, 8, 16, 24, 32, 40, 56, 64];
const RADII: [string, string][] = [["xs", "2px"], ["sm", "4px"], ["md", "8px"], ["lg", "14px"], ["sheet", "22px"]];

function Section({ n, title, intro, children }: { n: string; title: string; intro?: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-12">
      <p className="t-label t-num text-ink-3">{n}</p>
      <h2 className="t-title mt-2">{title}</h2>
      {intro && <p className="mt-3 max-w-[60ch] text-ink-2">{intro}</p>}
      <div className="mt-8">{children}</div>
    </section>
  );
}

export default function DesignSystem() {
  const theme = useStore((s) => s.theme);
  const set = useStore((s) => s.set);
  const [qty, setQty] = useState(1);
  const [on, setOn] = useState(true);
  const [chip, setChip] = useState("Signature");
  const [sheet, setSheet] = useState(false);
  const [bounce, setBounce] = useState(0);

  return (
    <main className="mx-auto max-w-[1040px] px-6 pb-24 pt-10 lg:px-10">
      <header className="flex items-center justify-between gap-4 pb-12">
        <Link href="/" className="flex items-center gap-3" aria-label="ATMOSFÉRA — open the app"><Logo size={40} /><span className="t-label tracking-[0.32em]">ATMOSFÉRA</span></Link>
        <div role="radiogroup" aria-label="Theme" className="flex gap-2">
          {(["light", "dark", "system"] as const).map((t) => <Chip key={t} active={theme === t} role="radio" aria-checked={theme === t} aria-pressed={undefined} onClick={() => set({ theme: t })}>{t === "system" ? "Auto" : t[0].toUpperCase() + t.slice(1)}</Chip>)}
        </div>
      </header>
      <p className="t-label text-ink-3">Design system · v0.1</p>
      <h1 className="t-display mt-3 max-w-[14ch]">Quiet, precise, unhurried.</h1>
      <p className="mt-6 max-w-[58ch] text-ink-2">The rules behind every screen of the ATMOSFÉRA app: a small palette taken from the logomark, two typefaces, an 8-point grid, hairlines instead of boxes, and motion that is felt more than seen.</p>

      <Section n="01" title="Logo" intro="The four official logomarks are used exactly as supplied, at their native 358:376 proportion. Graphite on light surfaces, bone on dark. The mark is never redrawn, recoloured, stretched or placed on photography without contrast.">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {([["grafito", "#F3F2EC", "Grafito"], ["hueso", "#1F2321", "Hueso"], ["negro", "#FAF9F6", "Negro"], ["blanco", "#111111", "Blanco"]] as const).map(([tone, bg, label]) => (
            <figure key={tone}>
              <div className="grid aspect-square place-items-center rounded-[var(--radius-md)] border border-line" style={{ background: bg }}><Logo size={96} tone={tone} /></div>
              <figcaption className="t-small mt-2 text-ink-3">{label} · on {bg}</figcaption>
            </figure>
          ))}
        </div>
        <p className="t-small mt-4 text-ink-3">Clear space: half the mark&rsquo;s width on every side. Minimum size: 24 px tall.</p>
      </Section>

      <Section n="02" title="Colour" intro="Graphite and Bone are read directly from the logo files and take priority over the suggested palette. Interface colours are semantic tokens that swap between light and dark.">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          {BRAND.map((c) => (
            <div key={c.name}>
              <div className="aspect-[4/3] rounded-[var(--radius-md)] border border-line" style={{ background: c.hex }} />
              <p className="mt-2 text-[14px]">{c.name}</p><p className="t-small t-num text-ink-3">{c.hex}</p><p className="t-small text-ink-3">{c.note}</p>
            </div>
          ))}
        </div>
        <h3 className="t-label mb-3 mt-10 text-ink-3">Semantic tokens · current theme</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {SEMANTIC.map((s) => (
            <div key={s} className="flex items-center gap-3"><span className="h-10 w-10 shrink-0 rounded-full border border-line-strong" style={{ background: `var(--${s})` }} /><code className="t-small">--{s}</code></div>
          ))}
        </div>
        <p className="t-small mt-6 max-w-[60ch] text-ink-3">Body and secondary text meet WCAG AA (4.5:1) on the canvas and on raised surfaces in both themes. Colour is never the only signal: states also change shape, weight or label.</p>
      </Section>

      <Section n="03" title="Typography" intro="Inter carries the interface (Neue Montreal is first in the stack and takes over as soon as its licensed files are added). Instrument Serif is the editorial voice, used large and never bold. Uppercase is reserved for small labels.">
        <div className="divide-y divide-line border-y border-line">
          {TYPE.map(([cls, sample, spec]) => (
            <div key={cls} className="grid gap-2 py-5 lg:grid-cols-[1fr_260px] lg:items-baseline">
              <p className={cls}>{sample}</p>
              <p className="t-small text-ink-3"><code>.{cls}</code> · {spec}</p>
            </div>
          ))}
        </div>
        <p className="t-num mt-6 text-[20px]">$6.50 · 1,180 · 16 oz <span className="t-small text-ink-3">— tabular figures (<code>.t-num</code>) wherever numbers change</span></p>
      </Section>

      <Section n="04" title="Space, radius and line" intro="Everything sits on an 8-point grid with 24 px page margins. Corners are barely rounded. Sections are separated by whitespace and hairlines rather than boxes and shadows.">
        <div className="flex flex-wrap items-end gap-4">
          {SPACE.map((s) => <div key={s} className="text-center"><div className="bg-ink" style={{ width: s, height: s }} /><p className="t-small t-num mt-2 text-ink-3">{s}</p></div>)}
        </div>
        <div className="mt-10 flex flex-wrap gap-4">
          {RADII.map(([name, v]) => <div key={name} className="text-center"><div className="h-20 w-20 border border-line-strong bg-surface" style={{ borderRadius: v }} /><p className="t-small mt-2 text-ink-3">{name} · {v}</p></div>)}
        </div>
        <p className="t-small mt-6 text-ink-3">Touch targets are at least 44 × 44 px; primary actions are 52 px tall and sit within thumb reach.</p>
      </Section>

      <Section n="05" title="Iconography" intro="One family: 24 px grid, 1.25 px stroke, round joins, monochrome. Icons inherit the text colour and always travel with a label or an accessible name.">
        <ul className="grid grid-cols-4 gap-x-4 gap-y-6 sm:grid-cols-8">
          {ICON_NAMES.map((n) => <li key={n} className="flex flex-col items-center gap-2"><Icon name={n} /><span className="t-small text-ink-3">{n}</span></li>)}
        </ul>
      </Section>

      <Section n="06" title="Components">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <h3 className="t-label mb-4 text-ink-3">Buttons</h3>
            <div className="grid gap-3">
              <button type="button" className="btn btn-primary">Add to bag — $6.50</button>
              <button type="button" className="btn btn-secondary">Order again</button>
              <div className="flex gap-3"><button type="button" className="btn btn-primary btn-sm flex-1">Start preparing</button><button type="button" className="btn btn-secondary btn-sm flex-1" disabled>Unavailable</button></div>
              <button type="button" className="btn btn-quiet self-start">Read the story</button>
            </div>
          </div>
          <div>
            <h3 className="t-label mb-4 text-ink-3">Selection</h3>
            <div role="radiogroup" aria-label="Example categories" className="flex flex-wrap gap-2">{["Signature", "Espresso", "Iced Coffee", "Matcha"].map((c) => <Chip key={c} active={chip === c} role="radio" aria-checked={chip === c} aria-pressed={undefined} onClick={() => setChip(c)}>{c}</Chip>)}</div>
            <div className="mt-6 flex items-center justify-between border-y border-line py-4"><span className="text-[15px]">Make this my daily ritual</span><Switch checked={on} onChange={setOn} label="Example switch" /></div>
            <div className="mt-6 flex items-center justify-between"><span className="t-label text-ink-3">Quantity</span><Stepper value={qty} onChange={setQty} label="Example quantity" /></div>
          </div>
          <div>
            <h3 className="t-label mb-4 text-ink-3">Fields</h3>
            <div className="grid gap-4">
              <Field label="Name"><input className="field" defaultValue="Camila Reyes" /></Field>
              <Field label="Email" error="Enter a valid email."><input className="field" defaultValue="camila@" aria-invalid="true" /></Field>
            </div>
          </div>
          <div>
            <h3 className="t-label mb-4 text-ink-3">Feedback</h3>
            <div className="flex items-center gap-6"><Spinner size={22} /><div className="skeleton h-4 w-40" /><span className="t-label flex items-center gap-2 text-ink-3"><span className="h-2 w-2 rounded-full bg-positive" />Live</span></div>
            <p role="status" className="mt-6 rounded-[var(--radius-sm)] bg-surface px-4 py-3 text-[14px]">Unavailable right now. You can still save it as a favorite.</p>
            <button type="button" className="btn btn-secondary btn-sm mt-6" onClick={() => setSheet(true)}>Open a bottom sheet</button>
          </div>
        </div>
      </Section>

      <Section n="07" title="Imagery" intro="Photography is edge to edge, low in saturation, lit from one side, with real shadow and negative space. Until campaign photography is supplied, products are shown as art-directed studio stills drawn in code; each one is replaced by setting a photo on the product.">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {([{ kind: "latte", tone: "bone", accent: "#C9A77F" }, { kind: "iced", tone: "stone", accent: "#B98A5E" }, { kind: "tee", tone: "bone", accent: "#F3F2EC" }, { kind: "hoodie", tone: "taupe", accent: "#1F2321" }] as const).map((a) => (
            <div key={a.kind} className="overflow-hidden rounded-[var(--radius-sm)]"><ProductArt art={a} /></div>
          ))}
        </div>
      </Section>

      <Section n="08" title="Motion" intro="Between 180 and 400 ms, eased out, with a soft spring on things you touch. Nothing loops for attention, audio never plays by itself, and every animation is removed when the device asks for reduced motion.">
        <dl className="grid gap-px overflow-hidden rounded-[var(--radius-md)] bg-line sm:grid-cols-2 lg:grid-cols-4">
          {[["Press feedback", "180 ms · scale 0.98"], ["Page and image reveal", "360–400 ms · ease-out"], ["Sheets, bag bar, selection", "Spring 420 / 38"], ["Haptics", "5–20 ms taps on Android; iOS falls back silently"]].map(([k, v]) => <div key={k} className="bg-surface p-5"><dt className="t-label text-ink-3">{k}</dt><dd className="mt-2 text-[14px]">{v}</dd></div>)}
        </dl>
        <div className="mt-6 flex items-center gap-6">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setBounce((n) => n + 1)}>Play the bag counter</button>
          <span className="relative inline-grid h-11 w-11 place-items-center"><Icon name="bag" /><span key={bounce} className="t-num absolute right-0 top-0 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-inverse px-1 text-[10px] font-medium text-on-inverse" style={{ animation: "pop 320ms var(--ease-spring)" }}>{bounce + 1}</span></span>
        </div>
      </Section>

      <Section n="09" title="Voice" intro="Short, warm, certain. Sentence case. No exclamation marks, no emoji, no urgency.">
        <ul className="grid gap-px overflow-hidden rounded-[var(--radius-md)] bg-line sm:grid-cols-2">
          {[["Your coffee is ready.", "Not: Your order #A-1234 is now READY!"], ["Your usual?", "Not: Reorder your favourites fast"], ["No new orders. Enjoy the quiet.", "Not: Queue empty"], ["Tu café está listo.", "Spanish is written, not translated word for word"]].map(([a, b]) => <li key={a} className="bg-surface p-5"><p className="t-heading">{a}</p><p className="t-small mt-2 text-ink-3">{b}</p></li>)}
        </ul>
      </Section>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Bottom sheet">
        <p className="text-ink-2">Sheets rise on a spring, trap focus, close on Escape or a downward drag, and return focus to where you were.</p>
        <button type="button" className="btn btn-primary mt-6 w-full" onClick={() => setSheet(false)}>Done</button>
      </Sheet>
    </main>
  );
}
