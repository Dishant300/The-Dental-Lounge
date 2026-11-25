"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

type Mode = "light" | "dark";
type ThemeCtx = {
  gradient: string;
  mode: Mode;
  setGradient: (g: string) => void;
  setMode: (m: Mode) => void;
  toggleMode: () => void;
};

const Ctx = createContext<ThemeCtx>({ gradient: "arihant", mode: "light", setGradient: () => {}, setMode: () => {}, toggleMode: () => {} });
const KEY = "sadc-theme";

export function ThemeProvider({ children, defaultGradient, defaultMode }: { children: ReactNode; defaultGradient: string; defaultMode: Mode }) {
  const [gradient, setG] = useState(defaultGradient);
  const [mode, setM] = useState<Mode>(defaultMode);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (saved?.gradient) setG(saved.gradient);
      if (saved?.mode) setM(saved.mode);
    } catch {}
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = gradient;
    root.classList.toggle("dark", mode === "dark");
    root.style.colorScheme = mode;
  }, [gradient, mode]);

  const persist = (g: string, m: Mode) => { try { localStorage.setItem(KEY, JSON.stringify({ gradient: g, mode: m })); } catch {} };
  const setGradient = useCallback((g: string) => { setG(g); setM((m) => { persist(g, m); return m; }); }, []);
  const setMode = useCallback((m: Mode) => { setM(m); setG((g) => { persist(g, m); return g; }); }, []);
  const toggleMode = useCallback(() => setMode(mode === "dark" ? "light" : "dark"), [mode, setMode]);

  return <Ctx.Provider value={{ gradient, mode, setGradient, setMode, toggleMode }}>{children}</Ctx.Provider>;
}

export const useTheme = () => useContext(Ctx);
