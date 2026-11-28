"use client";

import { useEffect, useRef, useState } from "react";
import { Moon, Palette, Sun, Check } from "lucide-react";
import { GRADIENTS } from "@/lib/themes";
import { useTheme } from "@/components/ThemeProvider";

export function ModeToggle({ className = "" }: { className?: string }) {
  const { mode, toggleMode } = useTheme();
  return (
    <button
      onClick={toggleMode}
      aria-label="Toggle dark mode"
      className={`rounded-xl border border-slate-200 bg-white/70 p-2 text-slate-700 backdrop-blur transition hover:bg-white dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800 ${className}`}
    >
      {mode === "dark" ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

export function GradientPicker({ compact = false }: { compact?: boolean }) {
  const { gradient, setGradient } = useTheme();
  return (
    <div className={`grid gap-2 ${compact ? "grid-cols-4" : "grid-cols-2 sm:grid-cols-4"}`}>
      {GRADIENTS.map((g) => (
        <button
          key={g.id}
          type="button"
          onClick={() => setGradient(g.id)}
          title={g.name}
          className={`group relative overflow-hidden rounded-xl border-2 p-0.5 transition ${gradient === g.id ? "border-slate-900 dark:border-white" : "border-transparent"}`}
        >
          <div className="h-10 w-full rounded-lg" style={{ backgroundImage: `linear-gradient(135deg, ${g.from}, ${g.to})` }} />
          {gradient === g.id && (
            <span className="absolute inset-0 grid place-items-center text-white">
              <Check size={18} strokeWidth={3} />
            </span>
          )}
          {!compact && <span className="mt-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">{g.name}</span>}
        </button>
      ))}
    </div>
  );
}

export function ThemeSwitcher({ hidePaletteOnMobile = false }: { hidePaletteOnMobile?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  return (
    <div className="flex items-center gap-1.5 sm:relative sm:gap-2" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Choose gradient theme"
        className={`${hidePaletteOnMobile ? "hidden md:inline-flex" : "inline-flex"} rounded-xl border border-slate-200 bg-white/70 p-2 text-slate-700 backdrop-blur transition hover:bg-white dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200`}
      >
        <Palette size={18} />
      </button>
      <ModeToggle />
      {open && (
        <div className="fixed inset-x-2 top-[4.25rem] z-50 rounded-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-64 border border-slate-200 bg-white p-3 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Gradient Theme</p>
          <GradientPicker compact />
        </div>
      )}
    </div>
  );
}
