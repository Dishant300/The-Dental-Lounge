"use client";

import { useEffect, useState } from "react";
import { api } from "@/components/admin/context";

export type DentistOption = { name: string; kind: "admin" | "dentist" };

// Short-lived cache: dedupes the burst of requests when several dropdowns mount together,
// but expires quickly so role changes (e.g. adding the Dentist role to a user) show up right away.
let cache: { at: number; list: Promise<DentistOption[]> } | null = null;
const CACHE_MS = 5_000;

function loadDentists() {
  if (!cache || Date.now() - cache.at > CACHE_MS) {
    const list = api<{ dentists: DentistOption[] }>("/api/dentists", { cache: "no-store" }).then((d) => d.dentists);
    const entry = { at: Date.now(), list };
    list.catch(() => { if (cache === entry) cache = null; });
    cache = entry;
  }
  return cache.list;
}

/** Users holding the Dentist role, shared by every dentist dropdown. */
export function useDentists() {
  const [list, setList] = useState<DentistOption[]>([]);
  useEffect(() => {
    let alive = true;
    loadDentists().then((d) => { if (alive) setList(d); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return list;
}

export function DentistSelect({
  value,
  onChange,
  required,
  className = "input",
  ariaLabel = "Dentist",
}: {
  value: unknown;
  onChange: (v: string) => void;
  required?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  const dentists = useDentists();
  const current = value === null || value === undefined ? "" : String(value);
  const known = dentists.some((d) => d.name === current);
  return (
    <select className={className} aria-label={ariaLabel} required={required} value={current} onChange={(e) => onChange(e.target.value)}>
      <option value="">— Select Dentist —</option>
      {dentists.map((d) => <option key={d.name} value={d.name}>{d.name}</option>)}
      {current && !known && <option value={current}>{current}</option>}
    </select>
  );
}
