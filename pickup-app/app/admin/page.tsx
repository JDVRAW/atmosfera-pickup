"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { Analytics, Customers, Inventory, Menu, Orders, Promotions, Refunds, RewardsAdmin, Stores, type AdminData } from "@/components/admin/sections";
import { Icon, type IconName } from "@/components/icons";
import { Logo } from "@/components/logo";
import { ErrorState, Spinner } from "@/components/ui";
import { api, ApiError } from "@/lib/client/api";
import { useApp } from "@/lib/client/app";
import { can, type Permission } from "@/lib/permissions";

const TABS: { id: string; label: string; icon: IconName; permission: Permission }[] = [
  { id: "orders", label: "Orders", icon: "receipt", permission: "orders.view" },
  { id: "menu", label: "Menu", icon: "cup", permission: "products.availability" },
  { id: "inventory", label: "Inventory", icon: "box", permission: "inventory.edit" },
  { id: "stores", label: "Stores", icon: "store", permission: "stores.edit" },
  { id: "customers", label: "Customers", icon: "users", permission: "customers.view" },
  { id: "promotions", label: "Promotions", icon: "tag", permission: "promotions.edit" },
  { id: "rewards", label: "Rewards", icon: "club", permission: "rewards.edit" },
  { id: "analytics", label: "Analytics", icon: "chart", permission: "analytics.view" },
  { id: "refunds", label: "Refunds", icon: "undo", permission: "refunds.issue" },
];

export default function Page() {
  return <Suspense><Admin /></Suspense>;
}

function Admin() {
  const router = useRouter();
  const tab = useSearchParams().get("tab") ?? "orders";
  const { toastMessage, toast } = useApp();
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setData(await api<AdminData>("/api/admin/overview")); setError(null); }
    catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) router.replace("/admin/login");
      else setError(e instanceof Error ? e.message : "Error");
    }
  }, [router]);
  useEffect(() => { load(); }, [load]);

  if (error) return <div className="grid min-h-dvh place-items-center"><ErrorState message={error} onRetry={load} /></div>;
  if (!data) return <div className="grid min-h-dvh place-items-center"><Spinner size={22} /></div>;

  const role = data.me.role;
  const tabs = TABS.filter((t) => can(role, t.permission));
  const active = tabs.find((t) => t.id === tab) ?? tabs[0];
  const lowStock = data.catalog.merch.flatMap((m) => m.variants).filter((v) => v.stock <= data.settings.lowStockThreshold).length;
  const props = { data, reload: load, toast };
  const signOut = async () => { await api("/api/auth/logout", { method: "POST" }); router.replace("/admin/login"); };

  return (
    <div className="lg:flex">
      <aside className="border-line lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col lg:border-r">
        <div className="flex h-16 items-center justify-between px-5">
          <Link href="/admin" className="flex items-center gap-3"><Logo size={30} /><span className="t-label">Dashboard</span></Link>
          <button type="button" onClick={signOut} className="t-label grid min-h-11 place-items-center px-2 text-ink-3 lg:hidden">Sign out</button>
        </div>
        <nav aria-label="Dashboard sections" className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line px-3 pb-2 lg:flex-1 lg:flex-col lg:overflow-visible lg:border-0 lg:pt-2">
          {tabs.map((t) => (
            <Link key={t.id} href={`/admin?tab=${t.id}`} aria-current={active.id === t.id ? "page" : undefined}
              className={`flex min-h-11 shrink-0 items-center gap-3 rounded-[var(--radius-sm)] px-3 text-[14px] transition-colors ${active.id === t.id ? "bg-inverse text-on-inverse" : "text-ink-2 hover:bg-surface"}`}>
              <Icon name={t.icon} size={18} />{t.label}
              {t.id === "inventory" && lowStock > 0 && <span className={`t-num ml-auto rounded-full px-2 text-[11px] ${active.id === t.id ? "bg-on-inverse text-inverse" : "bg-critical text-bg"}`} aria-label={`${lowStock} low-stock variants`}>{lowStock}</span>}
            </Link>
          ))}
        </nav>
        <div className="hidden border-t border-line p-5 lg:block">
          <p className="text-[14px]">{data.me.name}</p>
          <p className="t-label mt-1 text-ink-3">{role}</p>
          <div className="mt-3 flex gap-4"><Link href="/" className="t-label min-h-11 content-center text-ink-2 underline underline-offset-4">Customer app</Link><button type="button" onClick={signOut} className="t-label min-h-11 text-ink-2 underline underline-offset-4">Sign out</button></div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-5 pb-24 pt-6 lg:px-10 lg:pt-10">
        {active.id === "orders" && <Orders {...props} />}
        {active.id === "menu" && <Menu {...props} />}
        {active.id === "inventory" && <Inventory {...props} />}
        {active.id === "stores" && <Stores {...props} />}
        {active.id === "customers" && <Customers {...props} />}
        {active.id === "promotions" && <Promotions {...props} />}
        {active.id === "rewards" && <RewardsAdmin {...props} />}
        {active.id === "analytics" && <Analytics {...props} />}
        {active.id === "refunds" && <Refunds {...props} />}
      </main>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
        {toastMessage && <div className="rounded-full bg-inverse px-5 py-3 text-[13px] text-on-inverse shadow-[var(--shadow-lift)]">{toastMessage.text}</div>}
      </div>
    </div>
  );
}
