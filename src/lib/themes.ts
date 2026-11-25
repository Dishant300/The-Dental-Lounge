export type GradientTheme = {
  id: string;
  name: string;
  from: string;
  to: string;
  accent: string;
};

export const GRADIENTS: GradientTheme[] = [
  { id: "arihant", name: "Arihant Teal", from: "#0fb5b1", to: "#154f9c", accent: "#d4a017" },
  { id: "ocean", name: "Ocean Blue", from: "#0ea5e9", to: "#4f46e5", accent: "#f59e0b" },
  { id: "sunset", name: "Sunset Glow", from: "#f97316", to: "#db2777", accent: "#facc15" },
  { id: "royal", name: "Royal Violet", from: "#8b5cf6", to: "#4338ca", accent: "#f472b6" },
  { id: "emerald", name: "Emerald Mint", from: "#10b981", to: "#0f766e", accent: "#fbbf24" },
  { id: "berry", name: "Berry Bloom", from: "#ec4899", to: "#7c3aed", accent: "#22d3ee" },
  { id: "gold", name: "Golden Hour", from: "#f59e0b", to: "#dc2626", accent: "#0ea5e9" },
  { id: "midnight", name: "Midnight Sky", from: "#334155", to: "#0f172a", accent: "#38bdf8" },
];

export const DEFAULT_THEME = { gradient: "arihant", mode: "light" as "light" | "dark" };
