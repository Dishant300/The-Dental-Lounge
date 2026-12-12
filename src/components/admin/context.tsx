"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { CheckCircle2, Copy, ExternalLink, MessageCircle, Stethoscope, User, X } from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import { FINANCE_MODULES, type Action } from "@/lib/permissions";
import type { ClinicInfo } from "@/lib/notify";

export type WhatsAppDispatchItem = {
  target: "patient" | "doctor";
  label: string;
  recipient?: string | null;
  message?: string;
  status: string;
  link?: string | null;
  error?: string | null;
  autoOpened?: boolean;
};

export type WhatsAppDispatchModalState = {
  title: string;
  subtitle?: string;
  items: WhatsAppDispatchItem[];
} | null;

type Toast = { id: number; text: string; kind: "ok" | "err" };
type Ctx = {
  user: SessionUser;
  clinic: ClinicInfo;
  setClinic: (clinic: ClinicInfo) => void;
  refreshClinic: () => Promise<void>;
  openWhatsAppModal: (state: WhatsAppDispatchModalState) => void;
  can: (module: string, action?: Action) => boolean;
  toast: (text: string, kind?: "ok" | "err") => void;
};

const AdminCtx = createContext<Ctx | null>(null);

export function AdminProvider({ user, clinic: initialClinic, children }: { user: SessionUser; clinic: ClinicInfo; children: ReactNode }) {
  const [clinic, setClinic] = useState<ClinicInfo>(initialClinic);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [waModal, setWaModal] = useState<WhatsAppDispatchModalState>(null);

  useEffect(() => {
    setClinic(initialClinic);
  }, [initialClinic]);

  const toast = useCallback((text: string, kind: "ok" | "err" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  const refreshClinic = useCallback(async () => {
    try {
      const data = await api<{ clinic: ClinicInfo }>("/api/settings");
      if (data?.clinic) setClinic(data.clinic);
    } catch {}
  }, []);

  const can = useCallback(
    (module: string, action: Action = "view") =>
      (!FINANCE_MODULES.includes(module) || user.canViewFinance) && (user.isSuperAdmin || (user.permissions[module] ?? []).includes(action)),
    [user],
  );

  const copyMessage = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast("Message copied");
    } catch {
      toast("Could not copy message", "err");
    }
  };

  return (
    <AdminCtx.Provider value={{ user, clinic, setClinic, refreshClinic, openWhatsAppModal: setWaModal, can, toast }}>
      {children}
      {waModal && (
        <div className="fixed inset-0 z-[96] grid place-items-center bg-slate-900/60 p-3 backdrop-blur-sm sm:p-4" onMouseDown={() => setWaModal(null)}>
          <div role="dialog" aria-modal="true" aria-label={waModal.title} className="card animate-fadeUp flex max-h-[calc(100vh-2rem)] w-full max-w-xl flex-col overflow-hidden" onMouseDown={(e) => e.stopPropagation()}>
            <div className="grad flex items-center justify-between px-5 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <MessageCircle size={20} />
                <div>
                  <h3 className="text-base font-extrabold">{waModal.title}</h3>
                  {waModal.subtitle && <p className="text-xs text-white/80">{waModal.subtitle}</p>}
                </div>
              </div>
              <button type="button" aria-label="Close WhatsApp popup" onClick={() => setWaModal(null)} className="rounded-lg p-1 hover:bg-white/20"><X size={18} /></button>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
              {waModal.items.map((item) => {
                const isDoctor = item.target === "doctor";
                return (
                  <div key={item.target} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="grad grid h-8 w-8 place-items-center rounded-full text-white">
                          {isDoctor ? <Stethoscope size={15} /> : <User size={15} />}
                        </span>
                        <div>
                          <p className="text-sm font-bold text-slate-900 dark:text-white">{item.label}</p>
                          <p className="text-xs text-slate-500">{item.recipient || "No WhatsApp number saved"}</p>
                        </div>
                      </div>
                      {item.status === "sent" ? (
                        <span className="badge bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"><CheckCircle2 size={12} className="mr-1" /> Sent automatically</span>
                      ) : item.link ? (
                        <span className="badge bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">{item.autoOpened ? "WhatsApp tab opened" : "Click to send on WhatsApp"}</span>
                      ) : (
                        <span className="badge bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">{item.error || "Skipped"}</span>
                      )}
                    </div>
                    {item.message && (
                      <pre className="mt-3 max-h-32 overflow-y-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-3 font-sans text-xs text-slate-700 dark:bg-slate-800/70 dark:text-slate-200">{item.message}</pre>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {item.link && (
                        <a href={item.link} target="_blank" rel="noopener noreferrer" className="btn-primary !py-1.5 text-xs">
                          <ExternalLink size={14} /> {isDoctor ? "Send to Doctor on WhatsApp" : "Send to Patient on WhatsApp"}
                        </a>
                      )}
                      {item.message && (
                        <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={() => copyMessage(item.message!)}>
                          <Copy size={14} /> Copy Message
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              <p className="text-[11px] text-slate-400">
                Note: Browsers allow at most one automatic popup tab per click; if the second WhatsApp tab was blocked by your browser, use the button above to open it directly. Automatic background delivery without clicking Send requires WhatsApp Cloud API credentials.
              </p>
            </div>
            <div className="flex justify-end border-t border-slate-100 px-5 py-3 dark:border-slate-800">
              <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={() => setWaModal(null)}>Done</button>
            </div>
          </div>
        </div>
      )}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} className={`animate-fadeUp rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-xl ${t.kind === "ok" ? "bg-emerald-500" : "bg-rose-500"}`}>
            {t.text}
          </div>
        ))}
      </div>
    </AdminCtx.Provider>
  );
}

export function useAdmin() {
  const c = useContext(AdminCtx);
  if (!c) throw new Error("useAdmin outside provider");
  return c;
}

/* ------------------------------------------------------------------ */
/* Session token storage                                               */
/*   1. localStorage  – normal browsers                                */
/*   2. window.name   – embedded/sandboxed frames where storage is     */
/*                      blocked (survives reloads inside the frame)    */
/*   3. memory        – always                                         */
/* ------------------------------------------------------------------ */
export const TOKEN_KEY = "sadc_token";
const NAME_PREFIX = "sadc-session:";
export type StorageMode = "localStorage" | "window.name" | "memory" | "none";
let memToken: string | null = null;
let storageMode: StorageMode = "none";

export function getToken(): string | null {
  if (memToken) return memToken;
  if (typeof window === "undefined") return null;
  try {
    const v = localStorage.getItem(TOKEN_KEY);
    if (v) {
      memToken = v;
      storageMode = "localStorage";
      return v;
    }
  } catch {}
  try {
    if (window.name.startsWith(NAME_PREFIX)) {
      const v = window.name.slice(NAME_PREFIX.length);
      if (v) {
        memToken = v;
        storageMode = "window.name";
        return v;
      }
    }
  } catch {}
  return null;
}

export function setToken(t: string | null) {
  memToken = t;
  let persisted = false;
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
    persisted = true;
  } catch {}
  let named = false;
  try {
    if (t && !persisted) {
      window.name = NAME_PREFIX + t;
      named = true;
    } else if (window.name.startsWith(NAME_PREFIX)) window.name = "";
  } catch {}
  storageMode = !t ? "none" : persisted ? "localStorage" : named ? "window.name" : "memory";
}

export function sessionStorageMode(): StorageMode {
  return storageMode;
}

/* Optional access token for protected preview hosts (sent as a header when known). */
export const TRAFFIC_KEY = "e2b_traffic_token";
let memTraffic: string | null = null;
export function getTrafficToken(): string | null {
  if (memTraffic) return memTraffic;
  if (typeof window === "undefined") return null;
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("e2b-traffic-access-token");
    if (fromUrl) {
      memTraffic = fromUrl;
      try { localStorage.setItem(TRAFFIC_KEY, fromUrl); } catch {}
      return fromUrl;
    }
    return localStorage.getItem(TRAFFIC_KEY);
  } catch {
    return null;
  }
}
export function setTrafficToken(t: string | null) {
  memTraffic = t;
  try { if (t) localStorage.setItem(TRAFFIC_KEY, t); else localStorage.removeItem(TRAFFIC_KEY); } catch {}
}

export function authHeaders(): Record<string, string> {
  const h: Record<string, string> = {};
  const t = getToken();
  if (t) {
    h.Authorization = `Bearer ${t}`;
    h["X-Session-Token"] = t;
  }
  const tf = getTrafficToken();
  if (tf) h["e2b-traffic-access-token"] = tf;
  return h;
}

/* ------------------------------------------------------------------ */
/* API helpers                                                         */
/* ------------------------------------------------------------------ */
export const UNAUTH_EVENT = "sadc:unauthenticated";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

// If an intermediary strips auth headers, fall back to sending the token in the URL.
let queryTokenMode = false;
function withQueryToken(url: string) {
  const t = getToken();
  if (!t) return url;
  return `${url}${url.includes("?") ? "&" : "?"}_st=${encodeURIComponent(t)}`;
}

async function authedFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const run = (u: string) =>
    fetch(u, { ...init, cache: "no-store", headers: { ...authHeaders(), ...((init.headers as Record<string, string>) ?? {}) } });
  let res = await run(queryTokenMode ? withQueryToken(url) : url);
  if (res.status === 401 && !queryTokenMode && getToken()) {
    const retry = await run(withQueryToken(url));
    if (retry.status !== 401) {
      queryTokenMode = true;
      res = retry;
    }
  }
  return res;
}

export async function api<T = unknown>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  let res: Response;
  try {
    res = await authedFetch(url, {
      ...rest,
      headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...((rest.headers as Record<string, string>) ?? {}) },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch (e) {
    throw new ApiError(`Could not reach the server (${e instanceof Error ? e.message : "network error"})`, 0);
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && typeof window !== "undefined" && !url.startsWith("/api/auth/login")) {
    window.dispatchEvent(new Event(UNAUTH_EVENT));
  }
  if (!res.ok) throw new ApiError(data.error || data.message || `Request failed (${res.status})`, res.status);
  return data as T;
}

export async function downloadFile(url: string, filename: string) {
  const res = await authedFetch(url);
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new ApiError(d.error || `Download failed (${res.status})`, res.status);
  }
  const blob = await res.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
