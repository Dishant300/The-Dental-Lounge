"use client";

import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = oldOverflow; };
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto overscroll-contain bg-slate-900/60 p-2 backdrop-blur-sm sm:p-4" onMouseDown={onClose}>
      <div className="flex min-h-full w-full items-start justify-center sm:items-center">
        <div role="dialog" aria-modal="true" aria-label={title} className={`card animate-fadeUp my-auto flex max-h-[calc(100vh-1rem)] w-full flex-col overflow-hidden sm:max-h-[calc(100vh-2rem)] ${wide ? "max-w-4xl" : "max-w-2xl"}`} onMouseDown={(e) => e.stopPropagation()}>
          <div className="grad sticky top-0 z-10 flex shrink-0 items-center justify-between rounded-t-2xl px-4 py-3 text-white sm:px-6 sm:py-4">
            <h3 className="min-w-0 truncate text-base font-bold sm:text-lg">{title}</h3>
            <button type="button" aria-label="Close dialog" onClick={onClose} className="rounded-lg p-1 hover:bg-white/20"><X size={20} /></button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function StatCard({ label, value, sub, icon, accent }: { label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode; accent?: boolean }) {
  return (
    <div className={`relative overflow-hidden rounded-2xl p-5 shadow-sm ${accent ? "grad text-white" : "card"}`}>
      {!accent && <div className="grad absolute -right-6 -top-6 h-20 w-20 rounded-full opacity-10" />}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-xs font-bold uppercase tracking-wide ${accent ? "text-white/80" : "text-slate-500"}`}>{label}</p>
          <p className="mt-1 break-words text-xl font-black sm:text-2xl">{value}</p>
          {sub && <p className={`mt-1 text-xs ${accent ? "text-white/80" : "text-slate-500"}`}>{sub}</p>}
        </div>
        {icon && <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${accent ? "bg-white/20" : "grad text-white"}`}>{icon}</div>}
      </div>
    </div>
  );
}

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  confirmed: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300",
  completed: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  paid: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  signed: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  sent: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  cancelled: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300",
  failed: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300",
  unpaid: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300",
  "no-show": "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
  partial: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  "in-progress": "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300",
  link: "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300",
  simulated: "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300",
  online: "bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-900/40 dark:text-fuchsia-300",
};
export function Badge({ value }: { value: unknown }) {
  const v = String(value ?? "");
  return <span className={`badge ${STATUS_COLORS[v] ?? "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>{v || "-"}</span>;
}

export const DAY_OPTIONS = [
  { v: "1", l: "Today" },
  { v: "7", l: "7 Days" },
  { v: "30", l: "30 Days" },
  { v: "90", l: "90 Days" },
  { v: "365", l: "1 Year" },
  { v: "all", l: "All Time" },
];

export function DaysFilter({ value, onChange, from, to, onRange }: { value: string; onChange: (v: string) => void; from?: string; to?: string; onRange?: (f: string, t: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {DAY_OPTIONS.map((o) => (
        <button key={o.v} onClick={() => onChange(o.v)} className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${value === o.v ? "grad text-white shadow" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"}`}>
          {o.l}
        </button>
      ))}
      {onRange && (
        <span className="flex w-full items-center gap-1 text-xs sm:ml-1 sm:w-auto">
          <input type="date" aria-label="From date" className="input min-w-0 flex-1 !py-1 text-xs sm:!w-auto sm:flex-none" value={from ?? ""} onChange={(e) => onRange(e.target.value, to ?? "")} />
          <span>→</span>
          <input type="date" aria-label="To date" className="input min-w-0 flex-1 !py-1 text-xs sm:!w-auto sm:flex-none" value={to ?? ""} onChange={(e) => onRange(from ?? "", e.target.value)} />
        </span>
      )}
    </div>
  );
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3 sm:mb-6 sm:gap-4">
      <div className="min-w-0 max-w-full">
        <h1 className="break-words text-xl font-black text-slate-900 sm:text-2xl dark:text-white">{title}</h1>
        {subtitle && <p className="break-words text-sm text-slate-500">{subtitle}</p>}
      </div>
      <div className="flex max-w-full flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function fmtDate(v: unknown) {
  if (!v) return "-";
  const d = new Date(String(v));
  if (isNaN(d.getTime())) return String(v);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
