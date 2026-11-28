"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";
import { LogIn } from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import type { ClinicInfo } from "@/lib/notify";
import { api, ApiError, AdminProvider, setToken, UNAUTH_EVENT } from "@/components/admin/context";
import { AdminShell } from "@/components/admin/AdminShell";

export function AdminGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ user: SessionUser; clinic: ClinicInfo } | null>(null);
  const [error, setError] = useState("");
  const [unauth, setUnauth] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { user } = await api<{ user: SessionUser }>("/api/auth/me");
        const { clinic } = await api<{ clinic: ClinicInfo }>("/api/settings");
        if (!cancelled) setState({ user, clinic });
      } catch (e) {
        if (cancelled) return;
        if (e instanceof ApiError && e.status === 401) setUnauth(true);
        else setError(e instanceof Error ? e.message : "Failed to load");
      }
    })();
    // Session expired or rejected while the panel is open
    const onUnauth = () => {
      setToken(null);
      setUnauth(true);
    };
    window.addEventListener(UNAUTH_EVENT, onUnauth);
    return () => {
      cancelled = true;
      window.removeEventListener(UNAUTH_EVENT, onUnauth);
    };
  }, []);

  if (unauth) {
    return (
      <div className="grid min-h-screen place-items-center p-4">
        <div className="card w-full max-w-md p-8 text-center">
          <Image unoptimized src="/api/logo" alt="logo" width={72} height={72} className="mx-auto h-16 w-16 rounded-xl bg-white object-contain p-0.5" />
          <h1 className="mt-4 text-xl font-black text-slate-900 dark:text-white">Sign in required</h1>
          <p className="mt-2 text-sm text-slate-500">You need an authorised staff account to open the clinic panel.</p>
          <Link href="/admin/login" className="btn-primary mt-5 w-full py-3">
            <LogIn size={18} /> Go to Sign In
          </Link>
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="grid min-h-screen place-items-center p-6 text-center">
        <div className="card max-w-md p-8">
          <p className="text-lg font-bold text-rose-500">Could not load the admin panel</p>
          <p className="mt-2 text-sm text-slate-500">{error}</p>
          <button className="btn-primary mt-4" onClick={() => window.location.reload()}>Retry</button>
        </div>
      </div>
    );
  }
  if (!state) {
    return (
      <div className="grid min-h-screen place-items-center">
        <div className="flex flex-col items-center gap-3">
          <Image unoptimized src="/api/logo" alt="logo" width={72} height={72} className="h-16 w-16 animate-pulse rounded-xl bg-white object-contain p-0.5" />
          <p className="text-sm font-semibold text-slate-500">Loading clinic panel…</p>
        </div>
      </div>
    );
  }
  return (
    <AdminProvider user={state.user} clinic={state.clinic}>
      <AdminShell>{children}</AdminShell>
    </AdminProvider>
  );
}
