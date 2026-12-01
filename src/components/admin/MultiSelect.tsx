"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";

export type MultiOption = { value: string | number; label: string };

/** Dropdown with checkboxes — pick any number of options. Value is an array of option values. */
export function MultiSelect({
  options,
  value,
  onChange,
  placeholder = "— Select —",
  required,
}: {
  options: MultiOption[];
  value: unknown;
  onChange: (v: (string | number)[]) => void;
  placeholder?: string;
  required?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selected = (Array.isArray(value) ? value : value === null || value === undefined || value === "" ? [] : [value]).map(String);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  const emit = (keys: string[]) => onChange(options.filter((o) => keys.includes(String(o.value))).map((o) => o.value));
  const toggle = (k: string) => emit(selected.includes(k) ? selected.filter((s) => s !== k) : [...selected, k]);
  const chosen = options.filter((o) => selected.includes(String(o.value)));

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        className="input flex min-h-[38px] w-full items-center gap-1.5 text-left"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="flex flex-1 flex-wrap gap-1">
          {chosen.length === 0 && <span className="text-slate-400">{placeholder}</span>}
          {chosen.map((o) => (
            <span key={String(o.value)} className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-800 dark:bg-sky-900/40 dark:text-sky-200">
              {o.label}
              <span
                role="button"
                tabIndex={0}
                aria-label={`Remove ${o.label}`}
                className="cursor-pointer opacity-70 hover:opacity-100"
                onClick={(e) => { e.stopPropagation(); toggle(String(o.value)); }}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); toggle(String(o.value)); } }}
              >
                <X size={12} />
              </span>
            </span>
          ))}
        </span>
        <ChevronDown size={16} className="shrink-0 text-slate-400" />
      </button>
      {/* Keeps native "required" validation working for the form. */}
      {required && (
        <input tabIndex={-1} aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-0" required value={chosen.length ? "ok" : ""} onChange={() => {}} />
      )}
      {open && (
        <div role="listbox" aria-multiselectable className="absolute z-50 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
          {options.length === 0 && <p className="px-3 py-2 text-sm text-slate-400">No options</p>}
          {options.map((o) => {
            const k = String(o.value);
            const on = selected.includes(k);
            return (
              <button
                key={k}
                type="button"
                role="option"
                aria-selected={on}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                onClick={() => toggle(k)}
              >
                <span className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${on ? "border-sky-600 bg-sky-600 text-white" : "border-slate-300 dark:border-slate-600"}`}>
                  {on && <Check size={12} />}
                </span>
                {o.label}
              </button>
            );
          })}
          {chosen.length > 0 && (
            <button type="button" className="mt-1 w-full rounded-lg px-3 py-1.5 text-left text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => emit([])}>
              Clear selection
            </button>
          )}
        </div>
      )}
    </div>
  );
}
