"use client";
/* eslint-disable @next/next/no-img-element */
import { useId } from "react";
import type { Art } from "@/lib/types";

/**
 * Art-directed stills.
 *
 * Until the brand's own campaign photography is supplied, every product is
 * rendered as a quiet studio composition in the brand neutrals: directional
 * window light, a travertine-toned surface, soft contact shadows and film grain.
 * Set `art.photo` on any product (or pass `photo`) to replace a still with a
 * real photograph — nothing else needs to change.
 */

const TONES = {
  bone: { wall: "#E2DED3", floor: "#EEEBE2", light: "#F7F5EE", shade: "#1F2321" },
  white: { wall: "#EDEAE2", floor: "#F8F6F1", light: "#FFFFFF", shade: "#1F2321" },
  stone: { wall: "#B3AEA4", floor: "#C6C1B7", light: "#D8D3C9", shade: "#111111" },
  taupe: { wall: "#8E8579", floor: "#A39A8D", light: "#B8AFA2", shade: "#111111" },
  graphite: { wall: "#242826", floor: "#303432", light: "#3E4340", shade: "#000000" },
} as const;

const CERAMIC = "#ECE7DC";
const CREAM = "#F1E9DA";

function isDark(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 < 120;
}

const FLAT = new Set(["latte", "espresso", "matcha", "croissant", "tee", "hoodie", "cap", "tote"]);

export function ProductArt({ art, className = "", alt = "", ratio = "4/5", priority }: { art: Art; className?: string; alt?: string; ratio?: string; priority?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  if (art.photo) {
    return <img src={art.photo} alt={alt} loading={priority ? "eager" : "lazy"} className={`block h-full w-full object-cover ${className}`} style={{ aspectRatio: ratio }} />;
  }
  const tone = TONES[art.tone];
  const flat = FLAT.has(art.kind);
  const accent = art.accent ?? "#B68A5E";
  return (
    <svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" role={alt ? "img" : "presentation"} aria-label={alt || undefined} aria-hidden={alt ? undefined : true} className={`block h-full w-full ${className}`} style={{ aspectRatio: ratio }}>
      <defs>
        <filter id={`g${id}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.09 0" />
        </filter>
        <filter id={`b${id}`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14" /></filter>
        <filter id={`s${id}`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" /></filter>
        <linearGradient id={`l${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={tone.light} stopOpacity="0.9" />
          <stop offset="1" stopColor={tone.light} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`m${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0.16" />
          <stop offset="0.35" stopColor="#fff" stopOpacity="0.14" />
          <stop offset="1" stopColor="#000" stopOpacity="0.2" />
        </linearGradient>
      </defs>

      {/* Set */}
      <rect width="400" height="500" fill={flat ? tone.floor : tone.wall} />
      {!flat && <rect y="352" width="400" height="148" fill={tone.floor} />}
      {!flat && <rect y="352" width="400" height="1" fill={tone.shade} opacity="0.12" />}
      {/* Window light and mullion shadows */}
      <polygon points={flat ? "-40,60 250,-40 460,260 180,420" : "40,0 300,0 420,330 150,330"} fill={`url(#l${id})`} opacity={flat ? 0.8 : 0.55} />
      <g opacity="0.07" fill={tone.shade} filter={`url(#s${id})`}>
        <polygon points={flat ? "120,-20 136,-26 330,330 314,336" : "150,0 164,0 290,340 276,340"} />
        <polygon points={flat ? "-20,170 -14,154 420,300 414,316" : "60,120 64,108 400,190 396,202"} />
      </g>

      <g transform={flat ? undefined : "translate(200 352) scale(1.22) translate(-200 -352)"}><Subject kind={art.kind} accent={accent} id={id} shade={tone.shade} /></g>

      <rect width="400" height="500" filter={`url(#g${id})`} opacity="0.9" style={{ mixBlendMode: "multiply" }} />
    </svg>
  );
}

function Subject({ kind, accent, id, shade }: { kind: Art["kind"]; accent: string; id: string; shade: string }) {
  const blur = `url(#b${id})`;
  const soft = `url(#s${id})`;
  const metal = `url(#m${id})`;
  const logo = (x: number, y: number, size: number, dark: boolean, opacity = 0.85) => (
    <image href={`/brand/atmosfera-logomark-${dark ? "hueso" : "grafito"}.svg`} x={x - (size * 358) / 376 / 2} y={y - size / 2} width={(size * 358) / 376} height={size} opacity={opacity} />
  );

  switch (kind) {
    case "latte":
    case "espresso":
    case "matcha": {
      const r = kind === "espresso" ? 62 : kind === "matcha" ? 96 : 88;
      const cy = 262;
      return (
        <g>
          <ellipse cx="222" cy={cy + 26} rx={r + 46} ry={r + 40} fill={shade} opacity="0.28" filter={blur} />
          {kind !== "matcha" && <circle cx="200" cy={cy} r={r + 42} fill={CERAMIC} />}
          {kind !== "matcha" && <circle cx="200" cy={cy} r={r + 41} fill="none" stroke="#000" strokeOpacity="0.06" />}
          {kind !== "matcha" && <rect x={200 + r - 4} y={cy - 13} width="46" height="26" rx="13" fill={CERAMIC} stroke="#000" strokeOpacity="0.07" transform={`rotate(-32 200 ${cy})`} />}
          <ellipse cx="208" cy={cy + 8} rx={r + 6} ry={r + 5} fill={shade} opacity="0.22" filter={soft} />
          <circle cx="200" cy={cy} r={r} fill={kind === "matcha" ? "#2B2E2B" : "#F6F2E9"} />
          <circle cx="200" cy={cy} r={r - 9} fill={accent} />
          <circle cx="200" cy={cy} r={r - 9} fill="none" stroke="#000" strokeOpacity="0.18" strokeWidth="3" />
          {kind === "latte" && (
            <g fill={CREAM} opacity="0.92">
              <path d={`M200 ${cy + 44} C168 ${cy + 18} 160 ${cy - 14} 180 ${cy - 26} C192 ${cy - 33} 200 ${cy - 22} 200 ${cy - 16} C200 ${cy - 22} 208 ${cy - 33} 220 ${cy - 26} C240 ${cy - 14} 232 ${cy + 18} 200 ${cy + 44}Z`} />
              <ellipse cx="200" cy={cy - 40} rx="15" ry="8" opacity="0.8" />
              <ellipse cx="200" cy={cy - 54} rx="8" ry="4.5" opacity="0.6" />
            </g>
          )}
          {kind === "espresso" && <ellipse cx="190" cy={cy - 8} rx="26" ry="18" fill="#C59A6A" opacity="0.4" filter={soft} />}
          {kind === "matcha" && <ellipse cx="192" cy={cy - 10} rx="52" ry="44" fill="#fff" opacity="0.16" filter={soft} />}
          <path d={`M${200 - r + 16} ${cy - 22} A${r - 12} ${r - 12} 0 0 1 ${200 - 18} ${cy - r + 14}`} fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="2.5" strokeLinecap="round" />
          {kind === "espresso" && <rect x="92" y="352" width="118" height="6" rx="3" fill="#B9B9B4" transform="rotate(-18 150 355)" />}
        </g>
      );
    }
    case "croissant": {
      const dark = "#8A5A2B";
      return (
        <g>
          <ellipse cx="220" cy="292" rx="150" ry="140" fill={shade} opacity="0.26" filter={blur} />
          <circle cx="200" cy="262" r="134" fill={CERAMIC} />
          <circle cx="200" cy="262" r="104" fill="none" stroke="#000" strokeOpacity="0.05" />
          <ellipse cx="208" cy="278" rx="96" ry="52" fill={shade} opacity="0.22" filter={soft} />
          <g transform="rotate(-14 200 262)">
            {[-74, -40, 0, 40, 74].map((x, i) => {
              const h = [30, 44, 52, 44, 30][i];
              const y = Math.abs(x) * 0.22;
              return <ellipse key={x} cx={200 + x} cy={258 + y} rx="27" ry={h} fill={accent} stroke={dark} strokeOpacity="0.45" strokeWidth="1.5" transform={`rotate(${x * 0.42} ${200 + x} ${258 + y})`} />;
            })}
            {[-58, -20, 20, 58].map((x) => <path key={x} d={`M${200 + x} ${226 + Math.abs(x) * 0.2} q8 30 0 62`} fill="none" stroke={dark} strokeOpacity="0.35" strokeWidth="2" />)}
            <ellipse cx="192" cy="238" rx="60" ry="10" fill="#fff" opacity="0.22" filter={soft} />
          </g>
        </g>
      );
    }
    case "iced":
    case "tonic":
    case "matcha-iced": {
      const tall = kind === "tonic";
      const x = 150, w = 100, h = tall ? 220 : 190, y = 352 - h;
      const layers =
        kind === "matcha-iced" ? [["#DBA9A2", 0, 0.3], ["#F1EADD", 0.3, 0.62], [accent, 0.62, 1]] :
        kind === "tonic" ? [["#E9E6DC", 0, 0.55], [accent, 0.55, 1]] :
        [[accent, 0, 0.7], [CREAM, 0.7, 1]];
      return (
        <g>
          <polygon points={`${x + 8},352 ${x + w},352 ${x + w + 170},420 ${x + 90},430`} fill={shade} opacity="0.2" filter={blur} />
          <ellipse cx="200" cy="354" rx="58" ry="8" fill={shade} opacity="0.35" filter={soft} />
          <clipPath id={`c${id}`}><rect x={x} y={y} width={w} height={h} rx="10" /></clipPath>
          <g clipPath={`url(#c${id})`}>
            <rect x={x} y={y} width={w} height={h} fill="#fff" opacity="0.22" />
            {layers.map(([c, from, to], i) => {
              const top = y + 22 + (h - 22) * (1 - (to as number));
              return <rect key={i} x={x} y={top} width={w} height={(h - 22) * ((to as number) - (from as number)) + 1} fill={c as string} />;
            })}
            {kind === "iced" && <rect x={x} y={y + 22 + (h - 22) * 0.24} width={w} height="26" fill={CREAM} opacity="0.5" filter={soft} />}
            {[[164, y + 44, 12], [208, y + 36, -18], [186, y + 82, 28], [222, y + 96, -8], [160, y + 118, 16]].map(([cx, cy, rot], i) => (
              <rect key={i} x={(cx as number) - 17} y={(cy as number) - 17} width="34" height="34" rx="6" fill="#fff" opacity="0.3" stroke="#fff" strokeOpacity="0.5" transform={`rotate(${rot} ${cx} ${cy})`} />
            ))}
            <rect x={x} y={y} width={w} height={h} fill={metal} />
            <rect x={x + 10} y={y + 8} width="7" height={h - 24} rx="3.5" fill="#fff" opacity="0.4" />
          </g>
          <rect x={x} y={y} width={w} height={h} rx="10" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.5" />
          {/* condensation */}
          <g fill="#fff" opacity="0.55">
            {[[162, 0.5], [176, 0.62], [233, 0.56], [224, 0.7], [190, 0.76], [240, 0.82], [168, 0.86], [205, 0.9]].map(([cx, f], i) => <circle key={i} cx={cx} cy={y + h * (f as number)} r={i % 3 === 0 ? 2.2 : 1.4} />)}
          </g>
          {kind === "tonic" && <g><circle cx={x + w - 6} cy={y + 4} r="26" fill="#E8D9A8" stroke="#CDB46E" strokeWidth="3" /><circle cx={x + w - 6} cy={y + 4} r="17" fill="none" stroke="#fff" strokeOpacity="0.6" /></g>}
        </g>
      );
    }
    case "beans-bag": {
      const dark = isDark(accent === "#B68A5E" ? "#F3F2EC" : accent);
      const fill = accent === "#B68A5E" ? "#F3F2EC" : accent;
      return (
        <g>
          <polygon points="150,352 262,352 420,420 250,436" fill={shade} opacity="0.2" filter={blur} />
          <ellipse cx="204" cy="354" rx="70" ry="8" fill={shade} opacity="0.32" filter={soft} />
          <path d="M138 148 h124 l6 204 h-136 Z" fill={fill} />
          <path d="M138 148 h124 l6 204 h-136 Z" fill={metal} opacity="0.5" />
          <rect x="138" y="148" width="124" height="16" fill="#111" opacity="0.85" />
          <rect x="138" y="170" width="124" height="1" fill="#000" opacity="0.12" />
          {logo(200, 236, 58, dark, 0.9)}
          <g fill={dark ? "#F3F2EC" : "#1F2321"} opacity="0.55">
            <rect x="170" y="294" width="60" height="1.5" />
            <rect x="182" y="304" width="36" height="1.5" />
            <rect x="188" y="320" width="24" height="9" rx="1" opacity="0.8" />
          </g>
          <g fill="#5B3A28">
            {[[112, 372, 20], [96, 392, -30], [128, 398, 60], [300, 380, -10], [322, 396, 40]].map(([cx, cy, rot], i) => <ellipse key={i} cx={cx} cy={cy} rx="8" ry="5.5" transform={`rotate(${rot} ${cx} ${cy})`} />)}
          </g>
        </g>
      );
    }
    case "cup":
      return (
        <g>
          <polygon points="150,352 250,352 400,410 240,424" fill={shade} opacity="0.2" filter={blur} />
          <ellipse cx="200" cy="354" rx="62" ry="8" fill={shade} opacity="0.34" filter={soft} />
          <path d="M252 262 q44 4 40 40 q-4 30 -46 30" fill="none" stroke={accent} strokeWidth="14" strokeLinecap="round" />
          <path d="M142 232 h116 l-8 104 q-2 16 -18 16 h-64 q-16 0 -18 -16 Z" fill={accent} />
          <path d="M142 232 h116 l-8 104 q-2 16 -18 16 h-64 q-16 0 -18 -16 Z" fill={metal} opacity="0.7" />
          <ellipse cx="200" cy="232" rx="58" ry="9" fill="#000" opacity="0.18" />
          <ellipse cx="200" cy="233" rx="52" ry="6.5" fill="#3A2A20" opacity="0.75" />
        </g>
      );
    case "tumbler":
      return (
        <g>
          <polygon points="160,352 240,352 400,414 250,428" fill={shade} opacity="0.22" filter={blur} />
          <ellipse cx="200" cy="354" rx="50" ry="7" fill={shade} opacity="0.36" filter={soft} />
          <rect x="160" y="170" width="80" height="182" rx="8" fill={accent} />
          <rect x="160" y="170" width="80" height="182" rx="8" fill={metal} />
          <rect x="156" y="154" width="88" height="26" rx="6" fill="#161616" />
          <rect x="186" y="150" width="28" height="8" rx="4" fill="#2a2a2a" />
          {logo(200, 262, 30, isDark(accent), 0.7)}
        </g>
      );
    case "dripper":
      return (
        <g>
          <polygon points="150,352 250,352 410,416 250,430" fill={shade} opacity="0.2" filter={blur} />
          <ellipse cx="200" cy="354" rx="64" ry="8" fill={shade} opacity="0.32" filter={soft} />
          <path d="M150 262 q-6 60 4 82 q4 8 14 8 h64 q10 0 14 -8 q10 -22 4 -82 Z" fill="#fff" opacity="0.26" stroke="#fff" strokeOpacity="0.6" strokeWidth="1.5" />
          <path d="M149 306 q0 28 6 38 q4 8 13 8 h64 q9 0 13 -8 q6 -10 6 -38 Z" fill="#3A2417" opacity="0.88" />
          <path d="M132 176 h136 l-38 78 h-60 Z" fill={accent} />
          <path d="M132 176 h136 l-38 78 h-60 Z" fill={metal} opacity="0.7" />
          <rect x="156" y="252" width="88" height="12" rx="3" fill={accent} />
          <rect x="156" y="252" width="88" height="12" rx="3" fill="#000" opacity="0.08" />
          <ellipse cx="200" cy="176" rx="68" ry="8" fill="#000" opacity="0.16" />
        </g>
      );
    case "tee": {
      const d = "M152 132 L118 146 L62 196 L92 244 L122 224 L122 404 L278 404 L278 224 L308 244 L338 196 L282 146 L248 132 Q200 160 152 132 Z";
      return (
        <g>
          <path d={d} fill={shade} opacity="0.3" filter={blur} transform="translate(16 22)" />
          <path d={d} fill={accent} />
          <path d="M152 132 Q200 160 248 132 Q200 176 152 132Z" fill="#000" opacity="0.14" />
          <path d="M122 224 L122 404 M278 224 L278 404" stroke="#000" strokeOpacity="0.08" strokeWidth="2" />
          <path d="M150 250 q40 40 20 150 M236 236 q-26 70 6 168" stroke="#000" strokeOpacity="0.05" strokeWidth="6" fill="none" filter={soft} />
          {logo(200, 232, 34, isDark(accent), 0.55)}
        </g>
      );
    }
    case "hoodie": {
      const d = "M154 138 L110 160 L66 372 L106 384 L128 268 L128 412 L272 412 L272 268 L294 384 L334 372 L290 160 L246 138 Q200 176 154 138 Z";
      return (
        <g>
          <path d={d} fill={shade} opacity="0.32" filter={blur} transform="translate(16 22)" />
          <path d={d} fill={accent} />
          <path d="M154 138 Q200 76 246 138 Q200 182 154 138 Z" fill={accent} />
          <path d="M154 138 Q200 76 246 138 Q200 182 154 138 Z" fill="#000" opacity="0.16" />
          <path d="M168 138 Q200 104 232 138 Q200 164 168 138Z" fill="#000" opacity="0.3" />
          <path d="M158 330 h84 l10 58 h-104 Z" fill="#000" opacity="0.07" />
          <rect x="128" y="398" width="144" height="14" fill="#000" opacity="0.1" />
          <path d="M128 268 L128 400 M272 268 L272 400" stroke="#000" strokeOpacity="0.1" strokeWidth="2" />
          {logo(200, 246, 32, isDark(accent), 0.5)}
        </g>
      );
    }
    case "cap":
      return (
        <g>
          <ellipse cx="220" cy="300" rx="150" ry="80" fill={shade} opacity="0.3" filter={blur} />
          <path d="M92 292 Q92 176 200 176 Q300 176 300 286 Z" fill={accent} />
          <path d="M92 292 Q92 176 200 176 Q300 176 300 286 Z" fill={metal} opacity="0.6" />
          <path d="M200 176 Q176 230 180 290 M200 176 Q250 210 262 288" fill="none" stroke="#000" strokeOpacity="0.1" strokeWidth="1.5" />
          <path d="M284 262 Q372 268 382 308 Q322 322 86 296 Q200 300 284 262 Z" fill={accent} />
          <path d="M284 262 Q372 268 382 308 Q322 322 86 296 Q200 300 284 262 Z" fill="#000" opacity="0.14" />
          <circle cx="200" cy="176" r="5" fill={accent} stroke="#000" strokeOpacity="0.15" />
          {logo(222, 234, 30, isDark(accent), 0.6)}
        </g>
      );
    case "tote":
      return (
        <g>
          <rect x="140" y="226" width="150" height="190" fill={shade} opacity="0.3" filter={blur} />
          <path d="M162 214 Q162 108 200 108 Q238 108 238 214" fill="none" stroke={accent} strokeWidth="11" />
          <path d="M162 214 Q162 108 200 108 Q238 108 238 214" fill="none" stroke="#000" strokeOpacity="0.1" strokeWidth="11" />
          <rect x="124" y="206" width="152" height="194" rx="2" fill={accent} />
          <rect x="124" y="206" width="152" height="194" rx="2" fill={metal} opacity="0.35" />
          <rect x="124" y="206" width="152" height="12" fill="#000" opacity="0.06" />
          {logo(200, 304, 60, isDark(accent), 0.8)}
        </g>
      );
  }
}
