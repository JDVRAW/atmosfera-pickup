"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/logo";
import { Field, Spinner } from "@/components/ui";
import { api } from "@/lib/client/api";
import { useApp } from "@/lib/client/app";
import { isStaff } from "@/lib/permissions";
import type { User } from "@/lib/types";

export default function AdminLogin() {
  const router = useRouter();
  const { data, refresh } = useApp();
  const [form, setForm] = useState({ email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const { user } = await api<{ user: User }>("/api/auth/login", { method: "POST", body: form });
      if (!isStaff(user.role)) { await api("/api/auth/logout", { method: "POST" }); throw new Error("This account does not have staff access."); }
      await refresh();
      router.replace("/admin");
    } catch (err) { setError(err instanceof Error ? err.message : "Error"); setBusy(false); }
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-[400px] flex-col justify-center px-6 py-12">
      <Logo size={56} />
      <p className="t-label mt-8 text-ink-3">ATMOSFÉRA · Staff</p>
      <h1 className="t-title mt-2">Behind the bar.</h1>
      <form onSubmit={submit} className="mt-8 grid gap-4" noValidate>
        <Field label="Email"><input className="field" type="email" autoComplete="username" autoCapitalize="none" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label="Password"><input className="field" type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
        {error && <p role="alert" className="t-small text-critical">{error}</p>}
        <button type="submit" className="btn btn-primary mt-2" disabled={busy}>{busy ? <Spinner /> : "Sign in"}</button>
      </form>
      {data?.integrations.demo && (
        <div className="mt-10 rounded-[var(--radius-md)] bg-surface p-5">
          <p className="t-label text-ink-3">Demo staff accounts</p>
          <div className="mt-3 grid gap-px overflow-hidden rounded-[var(--radius-sm)] bg-line">
            {[["barista@atmosfera.cafe", "Barista"], ["manager@atmosfera.cafe", "Manager"], ["owner@atmosfera.cafe", "Owner"]].map(([email, role]) => (
              <button key={email} type="button" className="flex min-h-11 items-center justify-between bg-bg px-4 text-left text-[14px]" onClick={() => setForm({ email, password: data.integrations.demoPassword ?? "" })}><span>{email}</span><span className="t-small text-ink-3">{role}</span></button>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
