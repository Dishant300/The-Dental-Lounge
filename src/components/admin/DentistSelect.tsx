"use client";

import { useEffect, useState } from "react";
import { api } from "@/components/admin/context";

export type DentistOption = { name: string; kind: "admin" | "dentist" };

let cache: Promise<DentistOption[]> | null = null;

/** Users holding the Dentist role, shared by every dentist dropdown. */
export function useDentists() {
  const [list, setList] = useState<DentistOption[]>([]);
  useEffect(() => {
    let alive = true;
    cache ??= api<{ dentists: DentistOption[] }>("/api/dentists").then((d) => d.dentists).catch((e) => { cache = null; throw e; });
    cache.then((d) => { if (alive) setList(d); }).catch(() => {});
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
