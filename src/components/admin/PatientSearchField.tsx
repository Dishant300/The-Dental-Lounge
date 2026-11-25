"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, UserPlus, X } from "lucide-react";
import { api, useAdmin } from "@/components/admin/context";
import { Badge } from "@/components/admin/ui";
import { PatientLookupModal } from "@/components/admin/PatientLookupModal";
import type { Row } from "@/components/admin/ResourcePage";

export type SearchPatient = Row & {
  patientCode?: string | null;
  firstName: string;
  lastName?: string | null;
  phone?: string | null;
  email?: string | null;
  gender?: string | null;
  age?: number | null;
};

function labelOf(p: SearchPatient) {
  const name = `${p.firstName} ${p.lastName ?? ""}`.trim();
  const extra = [p.phone, p.patientCode].filter(Boolean).join(" · ");
  return extra ? `${name} (${extra})` : name;
}

export function PatientSearchField({
  value,
  onChange,
  patients: externalPatients,
  onPatientCreated,
  placeholder = "Type name, phone or patient ID to search…",
  emptyLabel,
  required,
  allowCreate = true,
  allowClear = true,
  showLookupButton = true,
  ariaLabel = "Search patient",
  className = "",
}: {
  value: string | number | null | undefined;
  onChange: (patientId: string, patient?: SearchPatient | null) => void;
  patients?: SearchPatient[];
  onPatientCreated?: (patient: SearchPatient) => void;
  placeholder?: string;
  emptyLabel?: string;
  required?: boolean;
  allowCreate?: boolean;
  allowClear?: boolean;
  showLookupButton?: boolean;
  ariaLabel?: string;
  className?: string;
}) {
  const { can } = useAdmin();
  const [internalPatients, setInternalPatients] = useState<SearchPatient[]>([]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [lookupOpen, setLookupOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (externalPatients && externalPatients.length > 0) return;
    api<{ data: SearchPatient[] }>("/api/patients?limit=2000&sort=firstName&dir=asc")
      .then((d) => setInternalPatients(d.data))
      .catch(() => {});
  }, [externalPatients]);

  const list = externalPatients && externalPatients.length > 0 ? externalPatients : internalPatients;
  const selectedId = value === null || value === undefined ? "" : String(value);
  const selectedPatient = useMemo(
    () => (selectedId ? list.find((p) => String(p.id) === selectedId) ?? null : null),
    [list, selectedId],
  );

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list.slice(0, 40);
    return list
      .filter((p) =>
        `${p.patientCode ?? ""} ${p.firstName} ${p.lastName ?? ""} ${p.phone ?? ""} ${p.email ?? ""}`
          .toLowerCase()
          .includes(q),
      )
      .slice(0, 60);
  }, [list, query]);

  const displayText = open
    ? query
    : selectedPatient
      ? labelOf(selectedPatient)
      : selectedId
        ? `Patient #${selectedId}`
        : "";

  const select = (p: SearchPatient | null) => {
    setOpen(false);
    setQuery("");
    if (p) onChange(String(p.id), p);
    else onChange("", null);
  };

  const handleLookupPick = (p: SearchPatient) => {
    setInternalPatients((prev) => (prev.some((x) => x.id === p.id) ? prev : [p, ...prev]));
    onPatientCreated?.(p);
    select(p);
  };

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <div className="flex gap-1.5">
        <div className="relative min-w-0 flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            className="input !pl-9 !pr-8"
            aria-label={ariaLabel}
            value={displayText}
            placeholder={emptyLabel && !selectedId ? emptyLabel : placeholder}
            onFocus={() => {
              setQuery("");
              setOpen(true);
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              if (!open) setOpen(true);
            }}
          />
          {required && (
            <input
              tabIndex={-1}
              aria-hidden="true"
              required
              value={selectedId}
              onChange={() => {}}
              className="pointer-events-none absolute bottom-0 left-0 h-px w-full opacity-0"
            />
          )}
          {allowClear && selectedId && (
            <button
              type="button"
              aria-label="Clear selected patient"
              onClick={() => select(null)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-white"
            >
              <X size={14} />
            </button>
          )}
        </div>
        {showLookupButton && (
          <button
            type="button"
            className="btn-ghost shrink-0 !px-3"
            onClick={() => setLookupOpen(true)}
            title="Open Patient Lookup / Create Patient"
            aria-label="Open patient lookup"
          >
            {allowCreate && can("patients", "create") ? <UserPlus size={15} /> : <Search size={15} />}
            <span className="hidden sm:inline">{allowCreate && can("patients", "create") ? "Lookup / New" : "Lookup"}</span>
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-full z-[70] mt-1 max-h-64 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
          {emptyLabel && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => select(null)}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition ${!selectedId ? "grad text-white" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}
            >
              <span>{emptyLabel}</span>
            </button>
          )}
          {filtered.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-400">
              <p>No patient matches &ldquo;{query}&rdquo;.</p>
              {allowCreate && can("patients", "create") && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setOpen(false);
                    setLookupOpen(true);
                  }}
                  className="btn-primary mt-2 !py-1 text-xs"
                >
                  <UserPlus size={13} /> Create New Patient
                </button>
              )}
            </div>
          ) : (
            filtered.map((p) => {
              const active = String(p.id) === selectedId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => select(p)}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition ${active ? "grad-soft ring-1 ring-[var(--p1)]" : "hover:bg-slate-100 dark:hover:bg-slate-800"}`}
                >
                  <span className="grad grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-black text-white">
                    {p.firstName.slice(0, 1)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                      <span className="truncate">{p.firstName} {p.lastName ?? ""}</span>
                      {p.patientCode && <Badge value={p.patientCode} />}
                    </span>
                    <span className="block truncate text-[11px] text-slate-500">
                      {p.phone || "No phone"}{p.email ? ` · ${p.email}` : ""}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}

      <PatientLookupModal open={lookupOpen} onClose={() => setLookupOpen(false)} onSelect={handleLookupPick} />
    </div>
  );
}
