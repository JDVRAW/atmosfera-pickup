/* eslint-disable @next/next/no-img-element */

/**
 * The official ATMOSFÉRA logomark. Always rendered from the supplied SVG files,
 * at their native 358:376 proportion — never redrawn or recoloured in code.
 *
 * tone="auto" shows graphite on light surfaces and bone on dark ones.
 */
export function Logo({ size = 32, tone = "auto", className = "" }: { size?: number; tone?: "auto" | "grafito" | "hueso" | "blanco" | "negro"; className?: string }) {
  const width = Math.round((size * 358) / 376);
  const img = (file: string, extra = "") => (
    <img src={`/brand/atmosfera-logomark-${file}.svg`} alt="" width={width} height={size} className={`${extra} ${className}`} style={{ width, height: size }} draggable={false} />
  );
  return (
    <span role="img" aria-label="ATMOSFÉRA" className="inline-flex shrink-0">
      {tone === "auto" ? <>{img("grafito", "dark:hidden")}{img("hueso", "hidden dark:block")}</> : img(tone)}
    </span>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return <span className={`t-label tracking-[0.32em] ${className}`}>ATMOSFÉRA</span>;
}
