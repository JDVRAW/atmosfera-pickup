"use client";
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Icon, type IconName } from "./icons";
import { haptic } from "@/lib/client/api";
import { useT } from "@/lib/client/app";
import { useStore } from "@/lib/client/store";

export const spring = { type: "spring", stiffness: 420, damping: 38, mass: 0.9 } as const;
export const ease = [0.22, 1, 0.36, 1] as const;

/* ───────── Bottom sheet ───────── */
export function Sheet({ open, onClose, title, children, footer, tall }: { open: boolean; onClose: () => void; title?: string; children: ReactNode; footer?: ReactNode; tall?: boolean }) {
  const reduce = useReducedMotion();
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && panel.current) {
        const items = panel.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])');
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => panel.current?.focus(), 30);
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; clearTimeout(t); prev?.focus?.(); };
  }, [open, onClose]);

  const onDragEnd = (_: unknown, info: PanInfo) => { if (info.offset.y > 110 || info.velocity.y > 600) onClose(); };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <motion.button type="button" aria-label="Close" tabIndex={-1} className="absolute inset-0 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.24 }} onClick={onClose} />
          <motion.div
            ref={panel}
            role="dialog" aria-modal="true" aria-labelledby={title ? titleId : undefined} tabIndex={-1}
            className={`relative flex w-full max-w-[520px] flex-col rounded-t-[22px] bg-bg shadow-[var(--shadow-sheet)] outline-none ${tall ? "h-[92dvh]" : "max-h-[88dvh]"}`}
            initial={reduce ? { opacity: 0 } : { y: "100%" }} animate={reduce ? { opacity: 1 } : { y: 0 }} exit={reduce ? { opacity: 0 } : { y: "100%" }}
            transition={reduce ? { duration: 0.18 } : spring}
            drag={reduce ? false : "y"} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }} onDragEnd={onDragEnd} dragListener={false}
          >
            <SheetHandle onClose={onClose} />
            {title && (
              <div className="flex items-center justify-between px-6 pb-4 pt-1">
                <h2 id={titleId} className="t-heading">{title}</h2>
                <button type="button" onClick={onClose} aria-label="Close" className="-mr-3 grid h-11 w-11 place-items-center"><Icon name="close" size={20} /></button>
              </div>
            )}
            <div className="no-scrollbar flex-1 overflow-y-auto overscroll-contain px-6 pb-6">{children}</div>
            {footer && <div className="hairline safe-b bg-bg px-6 pt-4"><div className="pb-4">{footer}</div></div>}
            {!footer && <div className="safe-b" />}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function SheetHandle({ onClose }: { onClose: () => void }) {
  return (
    <motion.div className="grid h-7 shrink-0 cursor-grab touch-none place-items-center active:cursor-grabbing" onPanEnd={(_, info) => { if (info.offset.y > 60) onClose(); }}>
      <span className="h-1 w-9 rounded-full bg-line-strong" />
    </motion.div>
  );
}

/* ───────── Small controls ───────── */
export function Chip({ active, children, onClick, ...rest }: { active?: boolean; children: ReactNode; onClick?: () => void } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" onClick={() => { haptic(5); onClick?.(); }} aria-pressed={active}
      className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-[13px] transition-colors duration-200 ${active ? "border-inverse bg-inverse text-on-inverse" : "border-line-strong text-ink"}`} {...rest}>
      {children}
    </button>
  );
}

export function Stepper({ value, onChange, min = 1, max = 20, label }: { value: number; onChange: (n: number) => void; min?: number; max?: number; label: string }) {
  const btn = "grid h-11 w-11 place-items-center disabled:opacity-30";
  return (
    <div className="inline-flex items-center rounded-full border border-line-strong" role="group" aria-label={label}>
      <button type="button" className={btn} disabled={value <= min} aria-label="Decrease" onClick={() => { haptic(5); onChange(value - 1); }}><Icon name="minus" size={16} /></button>
      <span className="t-num w-7 text-center text-[15px]" aria-live="polite">{value}</span>
      <button type="button" className={btn} disabled={value >= max} aria-label="Increase" onClick={() => { haptic(5); onChange(value + 1); }}><Icon name="plus" size={16} /></button>
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => { haptic(5); onChange(!checked); }}
      className={`relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors duration-200 ${checked ? "bg-inverse" : "bg-line-strong"}`}>
      <span className={`absolute left-[3px] top-[3px] h-6 w-6 rounded-full bg-bg transition-transform duration-200 ease-[var(--ease-spring)] ${checked ? "translate-x-5" : ""}`} />
    </button>
  );
}

export function FavButton({ productId, className = "" }: { productId: string; className?: string }) {
  const on = useStore((s) => s.favorites.includes(productId));
  const toggle = useStore((s) => s.toggleFavorite);
  const { t } = useT();
  return (
    <motion.button type="button" whileTap={{ scale: 0.86 }} transition={spring} aria-pressed={on} aria-label={on ? t("Remove from favorites", "Quitar de favoritos") : t("Add to favorites", "Agregar a favoritos")}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); haptic(); toggle(productId); }} className={`grid h-11 w-11 place-items-center ${className}`}>
      <Icon name="heart" size={20} filled={on} />
    </motion.button>
  );
}

/* ───────── Layout helpers ───────── */
export function TopBar({ title, back, right, transparent, eyebrow }: { title?: string; back?: boolean | string; right?: ReactNode; transparent?: boolean; /** The page has its own h1; render the bar title as plain text. */ eyebrow?: boolean }) {
  const router = useRouter();
  const { t } = useT();
  return (
    <header className={`safe-t sticky top-0 z-30 ${transparent ? "" : "bg-bg/95 backdrop-saturate-150"}`}>
      <div className="flex h-14 items-center justify-between px-3">
        <div className="flex w-20 items-center">
          {back && (
            <button type="button" aria-label={t("Back", "Atrás")} className="grid h-11 w-11 place-items-center"
              onClick={() => (typeof back === "string" ? router.push(back) : window.history.length > 1 ? router.back() : router.push("/"))}>
              <Icon name="chevronLeft" />
            </button>
          )}
        </div>
        {title && (eyebrow ? <p className="t-label truncate">{title}</p> : <h1 className="t-label truncate">{title}</h1>)}
        <div className="flex w-20 items-center justify-end">{right}</div>
      </div>
    </header>
  );
}

export function SectionHeader({ label, title, href, action }: { label?: string; title: string; href?: string; action?: string }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4 px-6">
      <div>
        {label && <p className="t-label mb-2 text-ink-3">{label}</p>}
        <h2 className="t-heading">{title}</h2>
      </div>
      {href && action && <Link href={href} className="t-label -my-3 flex min-h-11 shrink-0 items-center gap-1 text-ink-2">{action}<Icon name="chevronRight" size={14} /></Link>}
    </div>
  );
}

export function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className={className} initial={reduce ? false : { opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ duration: 0.4, ease, delay }}>
      {children}
    </motion.div>
  );
}

export function ImageReveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <div className={`overflow-hidden ${className}`}>
      <motion.div className="h-full w-full" initial={reduce ? false : { opacity: 0, scale: 1.04 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ duration: 0.4, ease }}>
        {children}
      </motion.div>
    </div>
  );
}

export function Empty({ icon, title, body, action }: { icon: IconName; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-8 py-16 text-center">
      <Icon name={icon} size={28} className="mb-5 text-ink-3" />
      <h2 className="t-heading mb-2">{title}</h2>
      {body && <p className="t-body mb-6 max-w-[280px] text-ink-2">{body}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  const { t } = useT();
  return (
    <div role="alert" className="flex flex-col items-center px-8 py-16 text-center">
      <Icon name="alert" size={28} className="mb-5 text-ink-3" />
      <h2 className="t-heading mb-2">{t("Something went quiet.", "Algo se quedó en silencio.")}</h2>
      <p className="t-body mb-6 max-w-[280px] text-ink-2">{message ?? t("We could not load this. Check your connection and try again.", "No pudimos cargar esto. Revisa tu conexión e inténtalo de nuevo.")}</p>
      {onRetry && <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>{t("Try again", "Reintentar")}</button>}
    </div>
  );
}

export function Row({ icon, title, detail, href, onClick, right, danger }: { icon?: IconName; title: string; detail?: string; href?: string; onClick?: () => void; right?: ReactNode; danger?: boolean }) {
  const inner = (
    <>
      {icon && <Icon name={icon} size={20} className="shrink-0 text-ink-2" />}
      <span className="min-w-0 flex-1 text-left">
        <span className={`block truncate text-[15px] ${danger ? "text-critical" : ""}`}>{title}</span>
        {detail && <span className="t-small block truncate text-ink-3">{detail}</span>}
      </span>
      {right ?? ((href || onClick) && <Icon name="chevronRight" size={16} className="shrink-0 text-ink-3" />)}
    </>
  );
  const cls = "flex min-h-[60px] w-full items-center gap-4 py-3";
  if (href) return <Link href={href} className={cls}>{inner}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{inner}</button>;
  return <div className={cls}>{inner}</div>;
}

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="t-label mb-2 block text-ink-2">{label}</span>
      {children}
      {error ? <span role="alert" className="t-small mt-2 block text-critical">{error}</span> : hint ? <span className="t-small mt-2 block text-ink-3">{hint}</span> : null}
    </label>
  );
}

export function Spinner({ size = 18 }: { size?: number }) {
  return <span role="status" aria-label="Loading" className="inline-block animate-spin rounded-full border border-current border-t-transparent" style={{ width: size, height: size }} />;
}
