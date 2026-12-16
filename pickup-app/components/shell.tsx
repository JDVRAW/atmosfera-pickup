"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Icon, type IconName } from "./icons";
import { Logo, Wordmark } from "./logo";
import { ErrorState, ease, spring } from "./ui";
import { AppProvider, useApp, useHydrated, useT } from "@/lib/client/app";
import { bagCount, useStore } from "@/lib/client/store";
import { formatMoney, priceLine } from "@/lib/pricing";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AppProvider>
      <ThemeSync />
      {children}
    </AppProvider>
  );
}

function ThemeSync() {
  const theme = useStore((s) => s.theme);
  const locale = useStore((s) => s.locale);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && mq.matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#111211" : "#F3F2EC");
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}

/* ───────── Splash ───────── */
function Splash() {
  const reduce = useReducedMotion();
  return (
    <motion.div key="splash" data-testid="splash" className="fixed inset-0 z-[60] grid place-items-center bg-bone" exit={{ opacity: 0 }} transition={{ duration: 0.4, ease }} aria-label="ATMOSFÉRA" role="img">
      <motion.div initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, ease }}>
        <Logo size={88} tone="grafito" />
      </motion.div>
    </motion.div>
  );
}

/* ───────── Navigation ───────── */
const NAV: { href: string; icon: IconName; en: string; es: string; match: (p: string) => boolean }[] = [
  { href: "/", icon: "home", en: "Home", es: "Inicio", match: (p) => p === "/" || p.startsWith("/journal") || p.startsWith("/radio") },
  { href: "/order", icon: "cup", en: "Order", es: "Ordenar", match: (p) => p.startsWith("/order") && !p.startsWith("/orders") },
  { href: "/shop", icon: "shop", en: "Shop", es: "Tienda", match: (p) => p.startsWith("/shop") },
  { href: "/rewards", icon: "club", en: "Rewards", es: "Club", match: (p) => p.startsWith("/rewards") || p.startsWith("/gift") },
  { href: "/profile", icon: "user", en: "Profile", es: "Perfil", match: (p) => p.startsWith("/profile") || p.startsWith("/signin") || p.startsWith("/orders") },
];

/** Screens with their own sticky action hide the tab bar. */
const isImmersive = (p: string) => /^\/(order|shop)\/[^/]+/.test(p) || p === "/bag" || p === "/signin";

function BottomNav() {
  const pathname = usePathname();
  const { t } = useT();
  return (
    <nav aria-label={t("Primary", "Principal")} className="safe-b fixed inset-x-0 bottom-0 z-40 mx-auto max-w-[520px] border-t border-line bg-bg">
      <ul className="flex h-16 items-stretch">
        {NAV.map((item) => {
          const active = item.match(pathname);
          return (
            <li key={item.href} className="flex-1">
              <Link href={item.href} aria-current={active ? "page" : undefined} className={`relative flex h-full flex-col items-center justify-center gap-1 transition-colors duration-200 ${active ? "text-ink" : "text-ink-3"}`}>
                {active && <motion.span layoutId="nav-dot" className="absolute top-0 h-px w-8 bg-ink" transition={spring} />}
                <Icon name={item.icon} size={22} />
                <span className="text-[10px] uppercase tracking-[0.12em]">{t(item.en, item.es)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function useBagSummary() {
  const { data } = useApp();
  const lines = useStore((s) => s.lines);
  const locale = useStore((s) => s.locale);
  return useMemo(() => {
    let total = 0;
    if (data) for (const l of lines) { try { total += priceLine(l, data.catalog, locale).total; } catch { /* stale line; fixed at the bag */ } }
    return { count: bagCount(lines), total };
  }, [data, lines, locale]);
}

/** Persistent, contextual bag: appears only when something has been added. */
function BagBar({ lifted }: { lifted: boolean }) {
  const { count, total } = useBagSummary();
  const { t, locale } = useT();
  const pathname = usePathname();
  const show = count > 0 && !isImmersive(pathname) && !pathname.startsWith("/orders/");
  return (
    <AnimatePresence>
      {show && (
        <motion.div className="pointer-events-none fixed inset-x-0 z-40 mx-auto max-w-[520px] px-4" style={{ bottom: `calc(${lifted ? "var(--nav-h)" : "0px"} + env(safe-area-inset-bottom, 0px) + 12px)` }}
          initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }} transition={spring}>
          <Link href="/bag" className="pointer-events-auto flex h-14 items-center justify-between rounded-[var(--radius-md)] bg-inverse px-5 text-on-inverse shadow-[var(--shadow-lift)]" aria-label={t(`View bag, ${count} items`, `Ver bolsa, ${count} artículos`)}>
            <span className="flex items-center gap-3">
              <span className="relative"><Icon name="bag" size={20} />
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span key={count} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={spring}
                    className="t-num absolute -right-2.5 -top-2 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-on-inverse px-1 text-[10px] font-medium text-inverse">{count}</motion.span>
                </AnimatePresence>
              </span>
              <span className="t-label ml-2">{t("View bag", "Ver bolsa")}</span>
            </span>
            <span className="t-num text-[15px]">{formatMoney(total, locale)}</span>
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Toast() {
  const { toastMessage } = useApp();
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-0 z-[70] mx-auto flex max-w-[520px] justify-center px-4" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 12px)" }}>
      <AnimatePresence>
        {toastMessage && (
          <motion.div key={toastMessage.id} initial={{ y: -16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -16, opacity: 0 }} transition={spring}
            className="rounded-full bg-inverse px-5 py-3 text-[13px] text-on-inverse shadow-[var(--shadow-lift)]">{toastMessage.text}</motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { data, error, refresh } = useApp();
  const hydrated = useHydrated();
  const pathname = usePathname();
  const seenSplash = useStore((s) => s.seenSplash);
  const [minElapsed, setMinElapsed] = useState(false);
  useEffect(() => { const t = setTimeout(() => setMinElapsed(true), 650); return () => clearTimeout(t); }, []);

  const ready = hydrated && !!data;
  // The splash plays once per launch; later navigations never wait on it.
  const showSplash = !seenSplash && (!ready || !minElapsed) && !error;
  useEffect(() => { if (ready && minElapsed && !seenSplash) useStore.getState().set({ seenSplash: true }); }, [ready, minElapsed, seenSplash]);

  const immersive = isImmersive(pathname);
  return (
    <div className="relative mx-auto min-h-dvh max-w-[520px] bg-bg sm:border-x sm:border-line">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:bg-inverse focus:px-4 focus:py-3 focus:text-on-inverse">Skip to content</a>
      <AnimatePresence>{showSplash && <Splash />}</AnimatePresence>
      {error && !data ? (
        <div className="grid min-h-dvh place-items-center"><ErrorState onRetry={refresh} /></div>
      ) : ready ? (
        <>
          <main id="main" style={{ paddingBottom: immersive ? 0 : "calc(var(--nav-h) + env(safe-area-inset-bottom, 0px) + 88px)" }}>{children}</main>
          <BagBar lifted={!immersive} />
          {!immersive && <BottomNav />}
        </>
      ) : (
        seenSplash && <ShellSkeleton />
      )}
      <Toast />
    </div>
  );
}

function ShellSkeleton() {
  return (
    <div className="px-6 pt-16" aria-busy="true">
      <div className="skeleton mb-4 h-4 w-24" />
      <div className="skeleton mb-8 h-10 w-56" />
      <div className="skeleton mb-4 h-[52vh] w-full" />
      <div className="skeleton h-24 w-full" />
    </div>
  );
}

export function BrandHeader({ right }: { right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <Link href="/" className="flex items-center gap-3" aria-label="ATMOSFÉRA — home">
        <Logo size={34} />
        <Wordmark />
      </Link>
      {right}
    </div>
  );
}

export function BagIconLink({ className = "" }: { className?: string }) {
  const { count } = useBagSummary();
  const { t } = useT();
  return (
    <Link href="/bag" className={`relative grid h-11 w-11 place-items-center ${className}`} aria-label={t(`Bag, ${count} items`, `Bolsa, ${count} artículos`)}>
      <Icon name="bag" />
      <AnimatePresence initial={false}>
        {count > 0 && (
          <motion.span key={count} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={spring}
            className="t-num absolute right-0.5 top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-inverse px-1 text-[10px] font-medium text-on-inverse">{count}</motion.span>
        )}
      </AnimatePresence>
    </Link>
  );
}
