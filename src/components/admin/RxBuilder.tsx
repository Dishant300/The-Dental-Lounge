"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Pill, Plus, ShieldAlert, Wand2 } from "lucide-react";
import { api, useAdmin } from "@/components/admin/context";

type Med = { id: number; name: string; form: string | null; strength: string | null; dosage: string | null; frequency: string | null; duration: string | null; instructions: string | null };
type MapRow = { medicationId: number; dosage: string | null; frequency: string | null; duration: string | null; instructions: string | null };
type Warn = { kind: "allergy" | "interaction"; severity: string; title: string; detail: string };

const rxLine = (m: Med, o?: Partial<MapRow>) => {
  const parts = [o?.dosage ?? m.dosage, o?.frequency ?? m.frequency, (o?.duration ?? m.duration) ? `for ${o?.duration ?? m.duration}` : ""].filter(Boolean).join(", ");
  const note = o?.instructions ?? m.instructions;
  return `${m.form ?? ""} ${m.name}${m.strength ? ` ${m.strength}` : ""}${parts ? ` — ${parts}` : ""}${note ? ` (${note})` : ""}`.trim();
};

export function RxBuilder({ value, onChange, patientId, treatmentId }: { value: string; onChange: (v: string) => void; patientId: unknown; treatmentId: unknown }) {
  const { toast, can } = useAdmin();
  const [meds, setMeds] = useState<Med[]>([]);
  const [check, setCheck] = useState<{ warnings: Warn[]; recognised: string[]; allergies: string | null } | null>(null);
  const [custom, setCustom] = useState({ name: "", directions: "", save: false });
  const firstTreatment = useRef<unknown>(undefined);
  const valueRef = useRef(value);
  valueRef.current = value;

  const loadMeds = () => api<{ data: Med[] }>("/api/medications?limit=500&f_isActive=true&sort=name&dir=asc").then((d) => { setMeds(d.data); return d.data; }).catch(() => [] as Med[]);
  useEffect(() => { loadMeds(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const addLines = (lines: string[]) => {
    const cur = valueRef.current.trimEnd();
    const fresh = lines.filter((l) => !cur.toLowerCase().includes(l.split(" — ")[0].toLowerCase()));
    if (!fresh.length) return 0;
    onChange(cur ? `${cur}\n${fresh.join("\n")}` : fresh.join("\n"));
    return fresh.length;
  };

  async function loadMapped(auto: boolean) {
    if (!treatmentId) return;
    try {
      const list = meds.length ? meds : await loadMeds();
      const { data } = await api<{ data: MapRow[] }>(`/api/treatment-medications?f_treatmentId=${Number(treatmentId)}&limit=50&sort=id&dir=asc`);
      const lines = data.map((r) => { const m = list.find((x) => x.id === r.medicationId); return m ? rxLine(m, r) : ""; }).filter(Boolean);
      if (!lines.length) { if (!auto) toast("No medicines are mapped to this treatment yet", "err"); return; }
      const n = addLines(lines);
      if (!auto) toast(n ? `Added ${n} mapped medicine(s)` : "Mapped medicines are already in the prescription");
    } catch (e) {
      if (!auto) toast((e as Error).message, "err");
    }
  }

  // Selecting a treatment fills the prescription from its mapped medicines (only when the Rx is still empty)
  useEffect(() => {
    if (firstTreatment.current === undefined) { firstTreatment.current = treatmentId ?? ""; return; }
    if (treatmentId && !valueRef.current.trim()) loadMapped(true);
  }, [treatmentId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Allergy and interaction check (re-runs as the prescription or the patient changes)
  useEffect(() => {
    if (!value.trim()) { setCheck(null); return; }
    const t = setTimeout(() => {
      api<{ warnings: Warn[]; recognised: string[]; allergies: string | null }>("/api/rx/check", { method: "POST", json: { patientId: patientId ? Number(patientId) : undefined, text: value } })
        .then(setCheck)
        .catch(() => setCheck(null));
    }, 450);
    return () => clearTimeout(t);
  }, [value, patientId]);

  async function addCustom() {
    const name = custom.name.trim();
    if (!name) return;
    addLines([`${name}${custom.directions.trim() ? ` — ${custom.directions.trim()}` : ""}`]);
    if (custom.save && can("medications", "create")) {
      try {
        await api("/api/medications", { method: "POST", json: { name, dosage: custom.directions.trim() || null, form: "" } });
        toast(`${name} saved to the medicine list`);
        loadMeds();
      } catch (e) { toast((e as Error).message, "err"); }
    }
    setCustom({ name: "", directions: "", save: custom.save });
  }

  return (
    <div className="space-y-2 rounded-2xl border border-slate-200 p-3 dark:border-slate-700">
      <div className="flex flex-wrap gap-2">
        <select className="input min-w-0 text-xs sm:!w-auto sm:min-w-[200px] sm:flex-1" aria-label="Add medicine from list" value="" onChange={(e) => { const m = meds.find((x) => x.id === Number(e.target.value)); if (m && !addLines([rxLine(m)])) toast(`${m.name} is already in the prescription`, "err"); }}>
          <option value="">＋ Add medicine from list…</option>
          {meds.map((m) => <option key={m.id} value={m.id}>{m.name} {m.strength ?? ""}</option>)}
        </select>
        <button type="button" className="btn-ghost text-xs" disabled={!treatmentId} onClick={() => loadMapped(false)} title={treatmentId ? "" : "Choose a treatment first"}>
          <Wand2 size={14} /> Medicines for this treatment
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input className="input min-w-0 text-xs sm:!w-auto sm:min-w-[150px] sm:flex-1" placeholder="Custom medicine name" aria-label="Custom medicine name" value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} />
        <input className="input min-w-0 text-xs sm:!w-auto sm:min-w-[150px] sm:flex-1" placeholder="Directions e.g. 1 tablet twice a day, 3 days" aria-label="Custom medicine directions" value={custom.directions} onChange={(e) => setCustom({ ...custom, directions: e.target.value })} />
        {can("medications", "create") && (
          <label className="flex items-center gap-1 text-[11px] font-semibold text-slate-500"><input type="checkbox" checked={custom.save} onChange={(e) => setCustom({ ...custom, save: e.target.checked })} /> save to list</label>
        )}
        <button type="button" className="btn-ghost text-xs" disabled={!custom.name.trim()} onClick={addCustom}><Plus size={14} /> Add custom</button>
      </div>
      <textarea className="input font-mono text-xs" rows={6} aria-label="Prescription" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Prescription lines appear here — you can also type freely" />
      {check?.allergies && <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300"><ShieldAlert size={14} /> Allergies on file: {check.allergies}</p>}
      {check && check.warnings.length > 0 && (
        <div className="space-y-1.5" role="alert">
          {check.warnings.map((w, i) => (
            <div key={i} className={`flex gap-2 rounded-xl border p-2.5 text-xs ${w.severity === "major" ? "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200" : "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"}`}>
              <AlertTriangle size={15} className="mt-0.5 shrink-0" />
              <p><b>{w.kind === "allergy" ? "ALLERGY" : "DRUG INTERACTION"} · {w.severity.toUpperCase()} — {w.title}.</b> {w.detail}</p>
            </div>
          ))}
        </div>
      )}
      {check && check.warnings.length === 0 && (
        <p className="flex items-start gap-1.5 text-xs text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
          <span>No alerts from the clinic&apos;s rule list{check.recognised.length ? ` for ${check.recognised.join(", ")}` : " (no listed medicines recognised in this text)"}.</span>
        </p>
      )}
      <p className="flex items-center gap-1.5 text-[11px] text-slate-400"><Pill size={12} /> Alerts only cover the rules saved under Medicines &amp; Rx Rules. They support, and do not replace, the dentist&apos;s judgement.</p>
    </div>
  );
}
