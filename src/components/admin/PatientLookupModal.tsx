"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, UserPlus, Users } from "lucide-react";
import { Modal, Badge } from "@/components/admin/ui";
import { api, useAdmin } from "@/components/admin/context";
import type { Row } from "@/components/admin/ResourcePage";

type Patient = Row & {
  patientCode?: string | null;
  firstName: string;
  lastName?: string | null;
  phone?: string | null;
  email?: string | null;
  gender?: string | null;
  age?: number | null;
};

export function PatientLookupModal({ open, onClose, onSelect }: { open: boolean; onClose: () => void; onSelect: (patient: Patient) => void }) {
  const { can, toast } = useAdmin();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", email: "", gender: "" });

  useEffect(() => {
    if (!open) return;
    setSearch("");
    setAdding(false);
    api<{ data: Patient[] }>("/api/patients?limit=2000&sort=firstName&dir=asc")
      .then((d) => setPatients(d.data))
      .catch((e) => toast((e as Error).message, "err"));
  }, [open, toast]);

  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return patients.slice(0, 60);
    return patients.filter((p) => `${p.patientCode ?? ""} ${p.firstName} ${p.lastName ?? ""} ${p.phone ?? ""} ${p.email ?? ""}`.toLowerCase().includes(q)).slice(0, 100);
  }, [patients, search]);

  async function createPatient(e: React.FormEvent) {
    e.preventDefault();
    const [firstName, ...rest] = form.name.trim().split(/\s+/);
    if (!firstName || !form.phone.trim()) return toast("Patient name and mobile number are required", "err");
    setBusy(true);
    try {
      const created = await api<Patient>("/api/patients", {
        method: "POST",
        json: { firstName, lastName: rest.join(" "), phone: form.phone.trim(), email: form.email.trim(), gender: form.gender || null, source: "walk-in" },
      });
      setPatients((p) => [created, ...p]);
      toast(`Patient ${created.patientCode ?? ""} created`);
      onSelect(created);
      onClose();
    } catch (e) {
      toast((e as Error).message, "err");
    } finally { setBusy(false); }
  }

  return (
    <Modal open={open} onClose={onClose} title={adding ? "Create Patient" : "Patient Lookup"}>
      {adding ? (
        <form className="space-y-4" onSubmit={createPatient}>
          <p className="text-sm text-slate-500">Create a patient record and attach it to the appointment without leaving this screen.</p>
          <div><label className="label">Patient / Guardian Name *</label><input className="input" autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Mobile Number *</label><input className="input" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></div>
            <div><label className="label">Email</label><input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          </div>
          <div><label className="label">Gender</label><select className="input" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}><option value="">Not specified</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select></div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between"><button type="button" className="btn-ghost" onClick={() => setAdding(false)}>Back to lookup</button><button className="btn-primary" disabled={busy}><UserPlus size={16} /> {busy ? "Creating…" : "Create & Select Patient"}</button></div>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative w-full min-w-0 sm:w-auto sm:min-w-[180px] sm:flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input className="input !pl-9" autoFocus value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, patient ID, phone or email" />
            </div>
            {can("patients", "create") && <button className="btn-primary" onClick={() => { setForm({ name: search.trim(), phone: "", email: "", gender: "" }); setAdding(true); }}><UserPlus size={16} /> New Patient</button>}
          </div>
          <div className="max-h-[55vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700">
            {results.length === 0 ? (
              <div className="p-8 text-center"><Users className="mx-auto text-slate-400" /><p className="mt-2 text-sm text-slate-500">No patient matches that search.</p>{can("patients", "create") && <button className="btn-ghost mt-3" onClick={() => { setForm({ name: search.trim(), phone: "", email: "", gender: "" }); setAdding(true); }}>Create this patient</button>}</div>
            ) : results.map((p) => (
              <button key={p.id} type="button" onClick={() => { onSelect(p); onClose(); }} className="flex w-full items-center gap-3 border-b border-slate-100 p-3 text-left transition last:border-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800">
                <span className="grad grid h-10 w-10 shrink-0 place-items-center rounded-full font-bold text-white">{p.firstName.slice(0, 1)}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 font-bold"><span className="truncate">{p.firstName} {p.lastName}</span><Badge value={p.patientCode ?? `#${p.id}`} /></span>
                  <span className="block truncate text-xs text-slate-500">{p.phone || "No phone"}{p.email ? ` · ${p.email}` : ""}{p.age ? ` · ${p.age} yrs` : ""}</span>
                </span>
                <span className="text-xs font-bold text-[var(--p2)] dark:text-[var(--p1)]">Select</span>
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-400">Showing up to {results.length} patients. Select a patient to fill the appointment details.</p>
        </div>
      )}
    </Modal>
  );
}
