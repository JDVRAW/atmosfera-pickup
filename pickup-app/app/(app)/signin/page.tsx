"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Logo } from "@/components/logo";
import { Field, Spinner, TopBar } from "@/components/ui";
import { api, ApiError } from "@/lib/client/api";
import { useApp, useData, useT } from "@/lib/client/app";
import { isStaff } from "@/lib/permissions";
import type { User } from "@/lib/types";

export default function Page() {
  return <Suspense><SignIn /></Suspense>;
}

function SignIn() {
  const params = useSearchParams();
  const router = useRouter();
  const { integrations } = useData();
  const { setUser, refresh } = useApp();
  const { t } = useT();
  const [mode, setMode] = useState<"signin" | "join">(params.get("mode") === "join" ? "join" : "signin");
  const [form, setForm] = useState({ name: "", email: "", password: "", birthday: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const next = params.get("next")?.startsWith("/") && !params.get("next")!.startsWith("//") ? params.get("next")! : "/profile";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const { user } = await api<{ user: User }>(mode === "join" ? "/api/auth/signup" : "/api/auth/login", { method: "POST", body: form });
      setUser(user);
      await refresh();
      router.replace(isStaff(user.role) && next === "/profile" ? "/admin" : next);
    } catch (err) {
      const code = err instanceof ApiError ? err.code : "";
      setError(code === "credentials" ? t("Email or password is incorrect.", "El correo o la contraseña son incorrectos.")
        : code === "exists" ? t("An account with this email already exists.", "Ya existe una cuenta con este correo.")
        : code === "password" ? t("Use at least 8 characters.", "Usa al menos 8 caracteres.")
        : code === "email" ? t("Enter a valid email.", "Escribe un correo válido.")
        : code === "name" ? t("Enter your name.", "Escribe tu nombre.")
        : err instanceof Error ? err.message : "Error");
      setBusy(false);
    }
  };
  const bind = (k: keyof typeof form) => ({ value: form[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value }) });

  return (
    <div className="min-h-dvh pb-12">
      <TopBar back />
      <div className="px-6">
        <Logo size={56} />
        <h1 className="t-title mt-8">{mode === "join" ? t("Join the Club.", "Únete al Club.") : t("Welcome back.", "Qué gusto verte.")}</h1>
        <p className="mt-3 text-ink-2">{mode === "join" ? t("Earn points on every order and keep your ritual on any device.", "Gana puntos en cada pedido y lleva tu ritual a cualquier dispositivo.") : t("Sign in to see your points, orders and saved drinks.", "Inicia sesión para ver tus puntos, pedidos y bebidas guardadas.")}</p>

        <form onSubmit={submit} className="mt-8 grid gap-4" noValidate>
          {mode === "join" && <Field label={t("Name", "Nombre")}><input className="field" autoComplete="name" required {...bind("name")} /></Field>}
          <Field label={t("Email", "Correo")}><input className="field" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" required {...bind("email")} /></Field>
          <Field label={t("Password", "Contraseña")} hint={mode === "join" ? t("At least 8 characters.", "Al menos 8 caracteres.") : undefined}><input className="field" type="password" autoComplete={mode === "join" ? "new-password" : "current-password"} required {...bind("password")} /></Field>
          {mode === "join" && <Field label={t("Birthday (optional)", "Cumpleaños (opcional)")} hint={t("For your birthday drink.", "Para tu bebida de cumpleaños.")}><input className="field" type="date" autoComplete="bday" {...bind("birthday")} /></Field>}
          {error && <p role="alert" className="t-small text-critical">{error}</p>}
          <button type="submit" className="btn btn-primary mt-2" disabled={busy}>{busy ? <Spinner /> : mode === "join" ? t("Create account", "Crear cuenta") : t("Sign in", "Iniciar sesión")}</button>
        </form>

        <button type="button" className="btn btn-quiet mt-4" onClick={() => { setMode(mode === "join" ? "signin" : "join"); setError(null); }}>
          {mode === "join" ? t("I already have an account", "Ya tengo cuenta") : t("Create an account", "Crear una cuenta")}
        </button>
        <p className="t-small mt-6 text-ink-3">{t("Prefer not to? ", "¿Prefieres no hacerlo? ")}<Link href="/order" className="underline underline-offset-4">{t("Continue as a guest", "Continúa como invitado")}</Link>.</p>

        {integrations.demo && mode === "signin" && (
          <div className="mt-10 rounded-[var(--radius-md)] bg-surface p-5">
            <p className="t-label text-ink-3">{t("Demo accounts", "Cuentas de demostración")}</p>
            <p className="t-small mt-2 text-ink-2">{t("Tap to fill. Shown only while the app runs on demo data.", "Toca para llenar. Solo aparece mientras la app usa datos de demostración.")}</p>
            <div className="mt-3 grid gap-px overflow-hidden rounded-[var(--radius-sm)] bg-line">
              {[["sofia@atmosfera.cafe", t("Customer · Inner Circle", "Cliente · Inner Circle")], ["barista@atmosfera.cafe", "Barista"], ["manager@atmosfera.cafe", t("Manager", "Gerente")], ["owner@atmosfera.cafe", t("Owner", "Propietario")]].map(([email, role]) => (
                <button key={email} type="button" className="flex min-h-11 items-center justify-between bg-bg px-4 text-left text-[14px]" onClick={() => setForm({ ...form, email, password: integrations.demoPassword ?? "" })}>
                  <span>{email}</span><span className="t-small text-ink-3">{role}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
