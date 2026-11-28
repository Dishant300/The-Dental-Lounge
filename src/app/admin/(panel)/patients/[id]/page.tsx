"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Phone, Mail, MapPin, Droplets, AlertCircle, FileSignature } from "lucide-react";
import { api, useAdmin } from "@/components/admin/context";
import { Badge, StatCard, fmtDate } from "@/components/admin/ui";
import { SendNotification } from "@/components/admin/SendNotification";
import { ProgressNotesView } from "@/components/admin/ProgressNotesView";
import { ageFromDob, formatINR } from "@/lib/utils";

type P = Record<string, unknown> & { id: number; firstName: string; lastName: string | null; phone: string | null; email: string | null };
type R = Record<string, unknown> & { id: number };

export default function PatientProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { toast } = useAdmin();
  const [p, setP] = useState<P | null>(null);
  const [records, setRecords] = useState<R[]>([]);
  const [appts, setAppts] = useState<R[]>([]);
  const [invs, setInvs] = useState<R[]>([]);
  const [consents, setConsents] = useState<R[]>([]);
  const [tab, setTab] = useState<"emr" | "date-wise" | "all-summary" | "appointments" | "invoices" | "consents">("emr");

  useEffect(() => {
    api<P>(`/api/patients/${id}`).then(setP).catch((e) => toast(e.message, "err"));
    api<{ data: R[] }>(`/api/treatment-records?f_patientId=${id}&limit=200`).then((d) => setRecords(d.data)).catch(() => {});
    api<{ data: R[] }>(`/api/appointments?f_patientId=${id}&limit=200`).then((d) => setAppts(d.data)).catch(() => {});
    api<{ data: R[] }>(`/api/invoices?f_patientId=${id}&limit=200`).then((d) => setInvs(d.data)).catch(() => {});
    api<{ data: R[] }>(`/api/patient-consents?f_patientId=${id}&limit=200`).then((d) => setConsents(d.data)).catch(() => {});
  }, [id, toast]);

  if (!p) return <div className="text-slate-400">Loading patient…</div>;
  const billed = invs.reduce((s, i) => s + Number(i.total), 0);
  const paid = invs.reduce((s, i) => s + Number(i.paid), 0);
  const teeth = Array.from(new Set(records.flatMap((r) => String(r.toothNumbers ?? "").split(/[,\s]+/).filter(Boolean))));

  return (
    <div className="space-y-6">
      <Link href="/admin/patients" className="inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-[var(--p1)]"><ArrowLeft size={16} /> Back to patients</Link>
      <div className="card overflow-hidden">
        <div className="grad flex flex-wrap items-center gap-4 p-4 text-white sm:gap-5 sm:p-6">
          <div className="grid h-20 w-20 place-items-center rounded-2xl bg-white/20 text-3xl font-black">{p.firstName[0]}</div>
          <div className="flex-1">
            <p className="text-xs font-bold uppercase tracking-widest text-white/80">{String(p.patientCode ?? "")}</p>
            <h1 className="text-2xl font-black sm:text-3xl">{p.firstName} {p.lastName}</h1>
            <p className="text-sm text-white/90 capitalize">{String(p.gender ?? "")}{(ageFromDob(p.dob) ?? p.age) != null ? ` · ${ageFromDob(p.dob) ?? p.age} yrs` : ""}{p.bloodGroup ? ` · ${p.bloodGroup}` : ""} · Source: {String(p.source ?? "")}</p>
          </div>
          <div className="rounded-xl bg-white/15 p-2"><SendNotification type="custom" patientId={p.id} recipientEmail={p.email} recipientPhone={p.phone} /></div>
        </div>
        <div className="grid gap-4 p-6 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <p className="flex items-center gap-2"><Phone size={16} className="text-[var(--p1)]" /> {p.phone || "-"}</p>
          <p className="flex min-w-0 items-center gap-2 break-all"><Mail size={16} className="text-[var(--p1)]" /> {p.email || "-"}</p>
          <p className="flex min-w-0 items-center gap-2 break-words"><MapPin size={16} className="text-[var(--p1)]" /> {[p.address, p.city].filter(Boolean).join(", ") || "-"}</p>
          <p className="flex items-center gap-2"><Droplets size={16} className="text-[var(--p1)]" /> {String(p.bloodGroup ?? "-")}</p>
          {Boolean(p.allergies || p.medicalHistory) && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200 sm:col-span-2 lg:col-span-4">
              <p className="flex items-center gap-2 font-bold"><AlertCircle size={16} /> Medical Alerts</p>
              {p.allergies ? <p><b>Allergies:</b> {String(p.allergies)}</p> : null}
              {p.medicalHistory ? <p><b>History:</b> {String(p.medicalHistory)}</p> : null}
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Visits" value={appts.length} sub={`${appts.filter((a) => a.status === "completed").length} completed`} />
        <StatCard label="Procedures" value={records.length} sub={`${teeth.length} teeth treated`} />
        <StatCard label="Total Billed" value={formatINR(billed)} sub={`${invs.length} invoices`} />
        <StatCard label="Balance Due" value={formatINR(billed - paid)} sub={`Paid ${formatINR(paid)}`} accent={billed - paid > 0} />
      </div>

      {teeth.length > 0 && (
        <div className="card p-5">
          <h3 className="mb-3 font-bold">Dental Chart (FDI) – treated teeth highlighted</h3>
          <div className="space-y-2">
            {[
              [...Array.from({ length: 8 }, (_, i) => 18 - i), ...Array.from({ length: 8 }, (_, i) => 21 + i)],
              [...Array.from({ length: 8 }, (_, i) => 48 - i), ...Array.from({ length: 8 }, (_, i) => 31 + i)],
            ].map((rowTeeth, row) => (
              <div key={row} className="flex flex-wrap justify-center gap-1">
                {rowTeeth.map((n) => (
                  <span key={n} className={`grid h-9 w-9 place-items-center rounded-lg text-xs font-bold ${teeth.includes(String(n)) ? "grad text-white shadow" : "bg-slate-100 text-slate-500 dark:bg-slate-800"}`}>{n}</span>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <div className="flex flex-wrap gap-1 border-b border-slate-200 p-2 dark:border-slate-800">
          {([
            ["emr", "Clinical Records"],
            ["date-wise", "Visit Date-wise Notes"],
            ["all-summary", "All Dates Summary"],
            ["appointments", "Appointments"],
            ["invoices", "Invoices"],
            ["consents", "Consents"],
          ] as const).map(([key, label]) => (
            <button key={key} onClick={() => setTab(key)} className={`rounded-xl px-4 py-2 text-sm font-bold ${tab === key ? "grad text-white" : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"}`}>{label}</button>
          ))}
        </div>
        <div className="p-5">
          {tab === "date-wise" && <ProgressNotesView mode="date-wise" fixedPatientId={Number(id)} />}
          {tab === "all-summary" && <ProgressNotesView mode="all-summary" fixedPatientId={Number(id)} />}
          {tab === "emr" && (
            <div className="space-y-3">
              {records.length === 0 && <p className="text-sm text-slate-400">No clinical records yet. <Link className="font-bold text-[var(--p2)]" href="/admin/emr">Add one →</Link></p>}
              {records.map((r) => (
                <div key={r.id} className="rounded-xl border border-slate-100 p-4 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold">{String(r.treatmentName)} <span className="ml-2 text-xs font-semibold text-slate-500">Tooth {String(r.toothNumbers || "-")}</span></p>
                    <div className="flex items-center gap-2 text-xs"><Badge value={r.status} /><span className="text-slate-500">{fmtDate(r.date)}</span><span className="font-bold">{formatINR(r.cost as number)}</span></div>
                  </div>
                  <div className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
                    {r.chiefComplaint ? <p><b>Complaint:</b> {String(r.chiefComplaint)}</p> : null}
                    {r.diagnosis ? <p><b>Diagnosis:</b> {String(r.diagnosis)}</p> : null}
                    {r.procedureNotes ? <p className="sm:col-span-2"><b>Notes:</b> {String(r.procedureNotes)}</p> : null}
                    {r.prescription ? <p className="sm:col-span-2 rounded-lg bg-slate-50 p-2 dark:bg-slate-800"><b>Rx:</b> {String(r.prescription)}</p> : null}
                    {r.followUpDate ? <p><b>Follow-up:</b> {fmtDate(r.followUpDate)}</p> : null}
                  </div>
                </div>
              ))}
            </div>
          )}
          {tab === "appointments" && (
            <div className="table-wrap"><table><thead><tr><th>Date</th><th>Time</th><th>Treatment</th><th>Status</th><th>Source</th><th></th></tr></thead><tbody>
              {appts.map((a) => <tr key={a.id}><td>{fmtDate(a.date)}</td><td>{String(a.time)}</td><td>{String(a.treatmentType ?? "")}</td><td><Badge value={a.status} /></td><td><Badge value={a.source} /></td><td><SendNotification type="appointment" id={a.id} recipientEmail={p.email} recipientPhone={p.phone} compact /></td></tr>)}
            </tbody></table></div>
          )}
          {tab === "invoices" && (
            <div className="table-wrap"><table><thead><tr><th>Invoice</th><th>Date</th><th>Total</th><th>Paid</th><th>Status</th><th></th></tr></thead><tbody>
              {invs.map((i) => <tr key={i.id}><td className="font-mono text-xs font-bold">{String(i.invoiceNo)}</td><td>{fmtDate(i.date)}</td><td>{formatINR(i.total as number)}</td><td>{formatINR(i.paid as number)}</td><td><Badge value={i.status} /></td><td><SendNotification type="invoice" id={i.id} patientId={p.id} recipientEmail={p.email} recipientPhone={p.phone} compact /></td></tr>)}
            </tbody></table></div>
          )}
          {tab === "consents" && (
            <div className="space-y-2">
              {consents.length === 0 && <p className="text-sm text-slate-400">No consent forms. <Link className="font-bold text-[var(--p2)]" href="/admin/consents">Create one →</Link></p>}
              {consents.map((c) => (
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                  <p className="flex items-center gap-2 font-semibold"><FileSignature size={16} className="text-[var(--p1)]" /> {String(c.title)}</p>
                  <div className="flex items-center gap-3 text-xs"><Badge value={c.status} />{c.signedAt ? <span className="text-slate-500">{new Date(String(c.signedAt)).toLocaleString("en-IN")}</span> : null}<Link href={`/consent/${c.id}`} target="_blank" className="font-bold text-[var(--p2)] dark:text-[var(--p1)]">Open</Link></div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
