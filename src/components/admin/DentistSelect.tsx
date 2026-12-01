"use client";

import { useEffect, useState } from "react";
import { api, useAdmin } from "@/components/admin/context";

export type DentistOption = { name: string; kind: "admin" | "dentist" };

let cache: Promise<DentistOption[]> | null = null;

/** Admin (lead doctor) + Dentist-role users, shared by every dentist dropdown. */
export function useDentists() {
  const { clinic } = useAdmin();
  const [list, setList] = useState<DentistOption[]>(clinic.doctor ? [{ name: clinic.doctor, kind: "admin" }] : []);
  useEffect(() => {
    let alive = true;
    cache ??= api<{ dentists: DentistOption[] }>("/api/dentists").then((d) => d.dentists).catch((e) => { cache = null; throw e; });
    cache.then((d) => { if (alive && d.length) setList(d); }).catch(() => {});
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
  const admins = dentists.filter((d) => d.kind === "admin");
  const others = dentists.filter((d) => d.kind === "dentist");
  return (
    <select className={className} aria-label={ariaLabel} required={required} value={current} onChange={(e) => onChange(e.target.value)}>
      <option value="">— Select Dentist —</option>
      {admins.length > 0 && (
        <optgroup label="Admin">
          {admins.map((d) => <option key={`a-${d.name}`} value={d.name}>{d.name}</option>)}
        </optgroup>
      )}
      {others.length > 0 && (
        <optgroup label="Dentists">
          {others.map((d) => <option key={`d-${d.name}`} value={d.name}>{d.name}</option>)}
        </optgroup>
      )}
      {current && !known && <option value={current}>{current}</option>}
    </select>
  );
}
