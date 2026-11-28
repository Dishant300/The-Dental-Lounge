"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Lock, Mail, LogIn, Loader2, KeyRound, CheckCircle2, AlertTriangle } from "lucide-react";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { PWAInstallButton } from "@/components/PWAInstallButton";
import { api, ApiError, getToken, setToken, getTrafficToken, setTrafficToken, authHeaders, sessionStorageMode } from "@/components/admin/context";
import { APP_VERSION } from "@/lib/version";

type Health = { state: "checking" } | { state: "ok"; version: string } | { state: "fail"; detail: string };

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [traffic, setTraffic] = useState("");
  const [showTokenBox, setShowTokenBox] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [health, setHealth] = useState<Health>({ state: "checking" });
  const [env, setEnv] = useState({ embedded: false, storage: true });
  const [clinicName, setClinicName] = useState("");

  useEffect(() => {
    const t = getTrafficToken();
    if (t) setTraffic(t);

    let embedded = false;
    try { embedded = window.self !== window.top; } catch { embedded = true; }
    let storage = true;
    try { localStorage.setItem("sadc_probe", "1"); localStorage.removeItem("sadc_probe"); } catch { storage = false; }
    setEnv({ embedded, storage });

    // Can this browser frame reach the clinic server at all?
    fetch("/api/health", { cache: "no-store", headers: authHeaders() })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (r.ok && d.ok) setHealth({ state: "ok", version: String(d.version ?? "?") });
        else setHealth({ state: "fail", detail: d.message || d.error || `HTTP ${r.status}` });
        if (r.status === 403 && String(d.message ?? "").includes("traffic access token")) setShowTokenBox(true);
      })
      .catch((e) => setHealth({ state: "fail", detail: e instanceof Error ? e.message : "network error" }));

    fetch("/api/settings", { cache: "no-store", headers: authHeaders() })
      .then((r) => r.json())
      .then((d) => { if (d?.clinic?.name) setClinicName(d.clinic.name); })
      .catch(() => {});

    // Already signed in? go straight to the panel.
    if (getToken()) {
      api("/api/auth/me").then(() => router.replace("/admin")).catch(() => {});
    }
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      if (traffic.trim()) setTrafficToken(traffic.trim());
      let r: Response;
      try {
        r = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeaders() },
          cache: "no-store",
          body: JSON.stringify({ email: email.trim(), password }),
        });
      } catch (netErr) {
        throw new Error(`Could not reach the clinic server from this browser frame (${netErr instanceof Error ? netErr.message : "network error"}). Try opening the app in its own browser tab.`);
      }
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.token) {
        if (r.status === 403 && String(d.message ?? "").includes("traffic access token")) {
          setShowTokenBox(true);
          throw new Error("This preview host requires an access token. Paste it in the box below and sign in again.");
        }
        throw new Error(d.error || d.message || `Login failed (HTTP ${r.status})`);
      }
      setToken(d.token);
      // Prove the session token actually reaches the server before entering the panel.
      try {
        await api("/api/auth/me");
      } catch (verifyErr) {
        setToken(null);
        const code = verifyErr instanceof ApiError ? ` (HTTP ${verifyErr.status})` : "";
        throw new Error(`Password accepted, but the session could not be verified${code}: ${verifyErr instanceof Error ? verifyErr.message : "unknown error"}`);
      }
      router.replace("/admin");
    } catch (e) {
      setBusy(false);
      setErr(e instanceof Error ? e.message : "Login failed");
    }
  }

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden p-4">
      <div className="grad absolute inset-0" />
      <div className="absolute -left-20 top-10 h-80 w-80 rounded-full bg-white/20 blur-3xl animate-blob" />
      <div className="absolute -right-20 bottom-10 h-96 w-96 rounded-full bg-[var(--p3)]/30 blur-3xl animate-blob" style={{ animationDelay: "5s" }} />
      <div className="absolute right-4 top-4 flex items-center gap-2"><PWAInstallButton compact /><ThemeSwitcher /></div>
      <div className="card relative w-full max-w-md animate-fadeUp p-6 sm:p-8">
        <div className="text-center">
          <Image unoptimized src="/api/logo" alt="logo" width={88} height={88} className="mx-auto h-20 w-20 rounded-2xl bg-white object-contain p-1 shadow-lg" />
          <h1 className="mt-4 text-xl font-black text-slate-900 sm:text-2xl dark:text-white">{clinicName ? `${clinicName} ERP` : "Clinic ERP"}</h1>
          <p className="text-sm text-slate-500">Sign in to the clinic management panel</p>
        </div>

        {health.state === "fail" && (
          <div className="mt-4 flex gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            <p><b>This page cannot reach the clinic server</b> ({health.detail}). Sign-in will not work until it can — try opening the app in its own browser tab.</p>
          </div>
        )}

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <label className="label">Email</label>
            <div className="relative">
              <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input className="input !pl-9" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@clinic.in" />
            </div>
          </div>
          <div>
            <label className="label">Password</label>
            <div className="relative">
              <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input className="input !pl-9" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            </div>
          </div>
          {showTokenBox && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/30">
              <label className="label flex items-center gap-1 text-amber-700 dark:text-amber-300"><KeyRound size={14} /> Preview access token</label>
              <input className="input !bg-white dark:!bg-slate-900" value={traffic} onChange={(e) => setTraffic(e.target.value)} placeholder="Access token for this preview host" />
            </div>
          )}
          {err && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-600 dark:bg-rose-950/40">{err}</p>}
          <button className="btn-primary w-full py-3" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" size={18} /> : <LogIn size={18} />} Sign In
          </button>
        </form>

        <details className="mt-5 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
          <summary className="flex cursor-pointer items-center gap-1.5 font-semibold">
            {health.state === "ok" ? <CheckCircle2 size={14} className="text-emerald-500" /> : health.state === "fail" ? <AlertTriangle size={14} className="text-amber-500" /> : <Loader2 size={14} className="animate-spin" />}
            Connection check · Build v{APP_VERSION}
          </summary>
          <ul className="mt-2 space-y-1">
            <li>Server: {health.state === "ok" ? `reachable (build v${health.version})` : health.state === "fail" ? `NOT reachable — ${health.detail}` : "checking…"}</li>
            <li>Opened inside a preview frame: {env.embedded ? "yes" : "no"}</li>
            <li>Browser storage: {env.storage ? "available" : "blocked — using in-frame session instead"}</li>
            <li>Session kept in: {sessionStorageMode()}</li>
          </ul>
        </details>
        <p className="mt-4 text-center text-xs text-slate-400">Authorised staff only{clinicName ? ` · ${clinicName}` : ""}</p>
      </div>
    </div>
  );
}
