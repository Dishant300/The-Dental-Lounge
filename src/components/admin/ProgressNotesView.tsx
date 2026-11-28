"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, ClipboardCopy, Download, FileText, Printer, RefreshCw, Search, ArrowUpDown, AlertCircle, Stethoscope, Pill } from "lucide-react";
import { api, useAdmin } from "@/components/admin/context";
import { Badge, DaysFilter, StatCard, fmtDate } from "@/components/admin/ui";
import { PatientSearchField, type SearchPatient } from "@/components/admin/PatientSearchField";
import { SendNotification } from "@/components/admin/SendNotification";
import { esc, printDoc } from "@/components/admin/printDoc";
import { formatINR, toCSV } from "@/lib/utils";
import {
  buildAllDatesSummaryText,
  buildDateWiseNoteText,
  formatVisitDate,
  groupByVisitDate,
  patientFullName,
  summarizeAllDatesForPatient,
  type ProgressPatient,
  type ProgressRecord,
} from "@/lib/progress-notes";

type Mode = "date-wise" | "all-summary";

export function ProgressNotesView({
  mode,
  fixedPatientId,
}: {
  mode: Mode;
  fixedPatientId?: number;
}) {
  const { clinic, toast, can } = useAdmin();
  const [patients, setPatients] = useState<ProgressPatient[]>([]);
  const [records, setRecords] = useState<ProgressRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [patientId, setPatientId] = useState<string>(fixedPatientId ? String(fixedPatientId) : "");
  const [statusFilter, setStatusFilter] = useState("");
  const [q, setQ] = useState("");
  const [days, setDays] = useState("all");
  const [range, setRange] = useState<{ from?: string; to?: string }>({});
  const [order, setOrder] = useState<"desc" | "asc">(mode === "all-summary" ? "asc" : "desc");

  useEffect(() => {
    setOrder(mode === "all-summary" ? "asc" : "desc");
  }, [mode]);

  useEffect(() => {
    if (fixedPatientId) {
      setPatientId(String(fixedPatientId));
      api<ProgressPatient>(`/api/patients/${fixedPatientId}`)
        .then((p) => setPatients([p]))
        .catch(() => {});
      return;
    }
    api<{ data: ProgressPatient[] }>("/api/patients?limit=2000&sort=firstName&dir=asc")
      .then((d) => setPatients(d.data))
      .catch(() => {});
  }, [fixedPatientId]);

  const loadRecords = useCallback(() => {
    setLoading(true);
    const sp = new URLSearchParams({ limit: "2000", sort: "date", dir: "desc" });
    if (patientId) sp.set("f_patientId", patientId);
    if (statusFilter) sp.set("f_status", statusFilter);
    if (q.trim()) sp.set("q", q.trim());
    if (range.from || range.to) {
      if (range.from) sp.set("from", range.from);
      if (range.to) sp.set("to", range.to);
    } else if (days !== "all") {
      sp.set("days", days);
    }
    api<{ data: ProgressRecord[] }>(`/api/treatment-records?${sp}`)
      .then((d) => setRecords(d.data))
      .catch((e) => toast((e as Error).message, "err"))
      .finally(() => setLoading(false));
  }, [patientId, statusFilter, q, days, range, toast]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const patientMap = useMemo(() => {
    const m = new Map<number, ProgressPatient>();
    patients.forEach((p) => m.set(p.id, p));
    return m;
  }, [patients]);

  const selectedPatient = patientId ? patientMap.get(Number(patientId)) ?? null : null;
  const dateGroups = useMemo(() => groupByVisitDate(records, order), [records, order]);

  const patientSummaries = useMemo(() => {
    const byPatient = new Map<number, ProgressRecord[]>();
    for (const r of records) {
      const arr = byPatient.get(r.patientId) ?? [];
      arr.push(r);
      byPatient.set(r.patientId, arr);
    }
    return Array.from(byPatient.entries())
      .map(([pid, recs]) => summarizeAllDatesForPatient(patientMap.get(pid), recs, pid))
      .sort((a, b) => String(b.lastVisit ?? "").localeCompare(String(a.lastVisit ?? "")));
  }, [records, patientMap]);

  const singleSummary = useMemo(() => {
    if (!patientId) return null;
    return summarizeAllDatesForPatient(selectedPatient, records, Number(patientId));
  }, [patientId, selectedPatient, records]);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${label} copied to clipboard`);
    } catch {
      toast("Could not access clipboard", "err");
    }
  };

  const downloadCsv = (rows: Record<string, unknown>[], filename: string) => {
    const csv = toCSV(rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const printDateWise = () => {
    const who = selectedPatient ? patientFullName(selectedPatient, Number(patientId)) : "All Selected Patients";
    const sections = dateGroups
      .map(
        (g) =>
          `<div style="margin-top:18px;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden">` +
          `<div style="background:#f1f5f9;padding:8px 12px;font-weight:700;display:flex;justify-content:space-between"><span>${esc(formatVisitDate(g.date))}</span><span>${esc(g.entries.length)} procedure(s) · ${esc(formatINR(g.totalCost))}</span></div>` +
          `<table><thead><tr><th>Patient</th><th>Procedure</th><th>Tooth</th><th>Complaint & Diagnosis</th><th>Progress Notes & Rx</th><th>Status</th></tr></thead><tbody>` +
          g.entries
            .map((e) => {
              const pname = patientFullName(patientMap.get(e.patientId), e.patientId);
              const dx = [e.chiefComplaint ? `CC: ${e.chiefComplaint}` : "", e.diagnosis ? `Dx: ${e.diagnosis}` : ""].filter(Boolean).join("<br/>");
              const note = [
                e.procedureNotes ? `Note: ${esc(e.procedureNotes)}` : "",
                e.prescription ? `Rx: ${esc(e.prescription)}` : "",
                e.followUpDate ? `Follow-up: ${esc(e.followUpDate)}${e.followUpTime ? ` ${esc(e.followUpTime)}` : ""}` : "",
              ]
                .filter(Boolean)
                .join("<br/>");
              return `<tr><td>${esc(pname)}</td><td><b>${esc(e.treatmentName || "Procedure")}</b>${e.dentist ? `<br/><small>${esc(e.dentist)}</small>` : ""}</td><td>${esc(e.toothNumbers || "-")}</td><td>${dx ? dx.split("<br/>").map(esc).join("<br/>") : "-"}</td><td>${note || "-"}</td><td>${esc(e.status || "-")}</td></tr>`;
            })
            .join("") +
          `</tbody></table></div>`,
      )
      .join("");
    const ok = printDoc(
      `Visit Date-wise Progress Note – ${who}`,
      `<h2>VISIT DATE-WISE PROGRESS NOTE</h2><p><b>Scope:</b> ${esc(who)} · <b>Total Visits:</b> ${esc(dateGroups.length)} · <b>Entries:</b> ${esc(records.length)}</p>${sections || "<p>No clinical entries found.</p>"}`,
      clinic,
    );
    if (!ok) toast("Your browser blocked the print window — allow pop-ups for this site", "err");
  };

  const printAllDatesSummary = () => {
    if (!singleSummary) {
      const tableRows = patientSummaries
        .map(
          (s) =>
            `<tr><td><b>${esc(s.patientName)}</b><br/><small>${esc(s.patientCode)}</small></td><td>${esc(s.firstVisit || "-")} → ${esc(s.lastVisit || "-")} (${esc(s.totalVisits)})</td><td>${esc(s.teeth.join(", ") || "-")}</td><td>${esc(s.diagnoses.join("; ") || "-")}</td><td>${esc(s.treatments.join("; ") || "-")}</td><td class="r">${esc(formatINR(s.totalCost))}</td></tr>`,
        )
        .join("");
      const ok = printDoc(
        "All Dates Summarized Progress Notes",
        `<h2>ALL DATES SUMMARIZED PROGRESS NOTES</h2><table><thead><tr><th>Patient</th><th>Visit Span</th><th>Teeth</th><th>Diagnoses</th><th>Procedures</th><th class="r">Cost</th></tr></thead><tbody>${tableRows}</tbody></table>`,
        clinic,
      );
      if (!ok) toast("Your browser blocked the print window — allow pop-ups for this site", "err");
      return;
    }

    const alerts = [
      selectedPatient?.allergies ? `<b>Allergies:</b> ${esc(selectedPatient.allergies)}` : "",
      selectedPatient?.medicalHistory ? `<b>Medical History:</b> ${esc(selectedPatient.medicalHistory)}` : "",
    ]
      .filter(Boolean)
      .join(" · ");

    const timelineRows = singleSummary.timeline
      .map((g) =>
        g.entries
          .map(
            (e) =>
              `<tr><td>${esc(formatVisitDate(g.date))}</td><td><b>${esc(e.treatmentName || "Procedure")}</b></td><td>${esc(e.toothNumbers || "-")}</td><td>${esc([e.chiefComplaint, e.diagnosis].filter(Boolean).join(" / ") || "-")}</td><td>${esc(e.procedureNotes || "-")}</td><td>${esc(e.prescription || "-")}</td><td>${esc(e.status || "-")}</td></tr>`,
          )
          .join(""),
      )
      .join("");

    const ok = printDoc(
      `All Dates Summary – ${singleSummary.patientName}`,
      `<h2>ALL DATES SUMMARIZED PROGRESS NOTE</h2>
      <p><b>Patient:</b> ${esc(singleSummary.patientName)} (${esc(singleSummary.patientCode)})<br/>
      <b>Visit Span:</b> ${esc(singleSummary.firstVisit || "-")} → ${esc(singleSummary.lastVisit || "-")} (${esc(singleSummary.totalVisits)} visit date(s), ${esc(singleSummary.totalProcedures)} procedure(s))<br/>
      <b>Teeth Treated:</b> ${esc(singleSummary.teeth.join(", ") || "-")}<br/>
      <b>Total Clinical Cost:</b> ${esc(formatINR(singleSummary.totalCost))}${singleSummary.nextFollowUp ? ` · <b>Next/Last Follow-up:</b> ${esc(singleSummary.nextFollowUp)}` : ""}</p>
      ${alerts ? `<p style="background:#fef3c7;padding:8px 12px;border-radius:8px">${alerts}</p>` : ""}
      <table><thead><tr><th>Visit Date</th><th>Procedure</th><th>Tooth</th><th>Complaint / Dx</th><th>Progress Note</th><th>Prescription (Rx)</th><th>Status</th></tr></thead><tbody>${timelineRows}</tbody></table>`,
      clinic,
    );
    if (!ok) toast("Your browser blocked the print window — allow pop-ups for this site", "err");
  };

  const exportCsv = () => {
    if (mode === "date-wise") {
      downloadCsv(
        records.map((r) => ({
          visitDate: r.date,
          patient: patientFullName(patientMap.get(r.patientId), r.patientId),
          procedure: r.treatmentName ?? "",
          toothNumbers: r.toothNumbers ?? "",
          chiefComplaint: r.chiefComplaint ?? "",
          diagnosis: r.diagnosis ?? "",
          progressNotes: r.procedureNotes ?? "",
          prescription: r.prescription ?? "",
          status: r.status ?? "",
          cost: r.cost ?? 0,
          followUpDate: r.followUpDate ?? "",
          dentist: r.dentist ?? "",
        })),
        "visit-date-wise-progress-notes.csv",
      );
      return;
    }
    downloadCsv(
      patientSummaries.map((s) => ({
        patientCode: s.patientCode,
        patientName: s.patientName,
        totalVisitDates: s.totalVisits,
        totalProcedures: s.totalProcedures,
        firstVisit: s.firstVisit ?? "",
        lastVisit: s.lastVisit ?? "",
        teethTreated: s.teeth.join(", "),
        diagnoses: s.diagnoses.join("; "),
        procedures: s.treatments.join("; "),
        prescriptions: s.prescriptions.map((x) => `${x.date}: ${x.text.replace(/\n+/g, "; ")}`).join(" | "),
        nextFollowUp: s.nextFollowUp ?? "",
        totalCost: s.totalCost,
      })),
      "all-dates-summarized-progress-notes.csv",
    );
  };

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center gap-3 p-3">
        {!fixedPatientId && (
          <PatientSearchField
            className="w-full sm:w-72"
            value={patientId}
            patients={patients as SearchPatient[]}
            emptyLabel="All Patients"
            placeholder="Search patient filter…"
            allowCreate={false}
            showLookupButton={false}
            ariaLabel="Filter by patient"
            onChange={(pid) => setPatientId(pid)}
          />
        )}
        <div className="relative w-full min-w-0 sm:w-auto sm:min-w-[180px] sm:flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            className="input !pl-9"
            placeholder="Search procedure, diagnosis, tooth, complaint…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <select
          className="input min-w-0 flex-1 sm:!w-auto sm:flex-none"
          aria-label="Filter by clinical status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="planned">Planned</option>
          <option value="in-progress">In Progress</option>
          <option value="completed">Completed</option>
        </select>
        <button
          type="button"
          className="btn-ghost !py-2 text-xs"
          onClick={() => setOrder((o) => (o === "desc" ? "asc" : "desc"))}
        >
          <ArrowUpDown size={14} /> {order === "desc" ? "Newest First" : "Oldest First"}
        </button>
        <button type="button" className="btn-ghost !py-2" onClick={loadRecords} aria-label="Refresh notes">
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      <div className="card flex flex-wrap items-center justify-between gap-3 p-3">
        <DaysFilter
          value={days}
          onChange={(d) => {
            setDays(d);
            setRange({});
          }}
          from={range.from}
          to={range.to}
          onRange={(f, t) => setRange({ from: f, to: t })}
        />
        <div className="flex flex-wrap gap-2">
          {(mode === "date-wise" || singleSummary) && (
            <button
              type="button"
              className="btn-ghost !py-1.5 text-xs"
              disabled={records.length === 0}
              onClick={() =>
                mode === "date-wise"
                  ? copyText(
                      buildDateWiseNoteText(
                        dateGroups,
                        patientMap,
                        clinic.name,
                        selectedPatient ? patientFullName(selectedPatient, Number(patientId)) : undefined,
                      ),
                      "Visit date-wise progress note",
                    )
                  : copyText(buildAllDatesSummaryText(singleSummary!, selectedPatient, clinic.name), "All dates summary")
              }
            >
              <ClipboardCopy size={14} /> Copy Note
            </button>
          )}
          {can("emr", "export") && (
            <button type="button" className="btn-ghost !py-1.5 text-xs" disabled={records.length === 0} onClick={exportCsv}>
              <Download size={14} /> Export CSV
            </button>
          )}
          <button
            type="button"
            className="btn-primary !py-1.5 text-xs"
            disabled={records.length === 0}
            onClick={mode === "date-wise" ? printDateWise : printAllDatesSummary}
          >
            <Printer size={14} /> Print {mode === "date-wise" ? "Date-wise Note" : "Summary"}
          </button>
        </div>
      </div>

      {mode === "date-wise" ? (
        <div className="space-y-4">
          {!loading && dateGroups.length === 0 && (
            <div className="card p-10 text-center text-sm text-slate-400">No clinical progress notes found for this filter.</div>
          )}
          {dateGroups.map((g) => (
            <section key={g.date} className="card overflow-hidden">
              <div className="grad flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-white">
                <div className="flex items-center gap-2.5">
                  <CalendarDays size={18} />
                  <div>
                    <h3 className="font-extrabold">{formatVisitDate(g.date)}</h3>
                    <p className="text-xs text-white/80">
                      {g.entries.length} clinical note{g.entries.length === 1 ? "" : "s"}
                      {g.teeth.length > 0 ? ` · Teeth: ${g.teeth.join(", ")}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  {g.diagnoses.length > 0 && (
                    <span className="rounded-full bg-white/20 px-3 py-1">{g.diagnoses.join(" · ")}</span>
                  )}
                  <span className="rounded-full bg-white px-3 py-1 text-slate-900">{formatINR(g.totalCost)}</span>
                </div>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {g.entries.map((e) => {
                  const p = patientMap.get(e.patientId);
                  return (
                    <div key={e.id} className="space-y-2 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {!fixedPatientId && (
                            <Link
                              href={`/admin/patients/${e.patientId}`}
                              className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-[var(--p2)] hover:underline dark:bg-slate-800 dark:text-[var(--p1)]"
                            >
                              {patientFullName(p, e.patientId)}
                            </Link>
                          )}
                          <span className="font-bold text-slate-900 dark:text-white">{e.treatmentName || "Procedure"}</span>
                          {e.toothNumbers && <span className="badge grad-soft text-slate-700 dark:text-slate-200">Tooth {e.toothNumbers}</span>}
                        </div>
                        <div className="flex items-center gap-2 text-xs">
                          <Badge value={e.status} />
                          <span className="font-bold">{formatINR(e.cost)}</span>
                        </div>
                      </div>
                      <div className="grid gap-2 text-sm text-slate-600 sm:grid-cols-2 dark:text-slate-300">
                        {e.chiefComplaint && <p><b>Chief Complaint:</b> {e.chiefComplaint}</p>}
                        {e.diagnosis && <p><b>Diagnosis:</b> {e.diagnosis}</p>}
                        {e.procedureNotes && (
                          <p className="sm:col-span-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                            <b>Progress / Procedure Note:</b> {e.procedureNotes}
                          </p>
                        )}
                        {e.prescription && (
                          <p className="sm:col-span-2 flex items-start gap-2 rounded-xl border border-slate-200 p-3 font-mono text-xs dark:border-slate-700">
                            <Pill size={14} className="mt-0.5 shrink-0 text-[var(--p1)]" />
                            <span><b>Rx:</b> {e.prescription}</span>
                          </p>
                        )}
                        <div className="flex flex-wrap gap-4 text-xs text-slate-500 sm:col-span-2">
                          {e.dentist && <span><b>Dentist:</b> {e.dentist}</span>}
                          {e.followUpDate && <span><b>Follow-up:</b> {fmtDate(e.followUpDate)}{e.followUpTime ? ` at ${e.followUpTime}` : ""}</span>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : singleSummary ? (
        <div className="space-y-5">
          <div className="card overflow-hidden">
            <div className="grad flex flex-wrap items-center justify-between gap-4 p-5 text-white">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-white/80">All Dates Summarized Progress Note</p>
                <h2 className="mt-1 text-2xl font-black">{singleSummary.patientName} <span className="text-sm font-semibold text-white/80">({singleSummary.patientCode})</span></h2>
                <p className="mt-1 text-sm text-white/90">
                  {singleSummary.firstVisit ? `${fmtDate(singleSummary.firstVisit)} → ${fmtDate(singleSummary.lastVisit)}` : "No clinical visits recorded"}
                </p>
              </div>
              <div className="rounded-xl bg-white/15 p-2">
                <SendNotification
                  type="custom"
                  patientId={singleSummary.patientId}
                  recipientEmail={singleSummary.email}
                  recipientPhone={singleSummary.phone}
                  presetSubject={`Clinical Progress Summary – ${clinic.name}`}
                  presetMessage={buildAllDatesSummaryText(singleSummary, selectedPatient, clinic.name)}
                />
              </div>
            </div>
            {(selectedPatient?.allergies || selectedPatient?.medicalHistory) && (
              <div className="m-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                <p className="flex items-center gap-2 font-bold"><AlertCircle size={16} /> Medical Alerts</p>
                {selectedPatient.allergies && <p><b>Allergies:</b> {selectedPatient.allergies}</p>}
                {selectedPatient.medicalHistory && <p><b>Medical History:</b> {selectedPatient.medicalHistory}</p>}
              </div>
            )}
            <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Visit Dates" value={singleSummary.totalVisits} sub={`${singleSummary.totalProcedures} total procedure(s)`} />
              <StatCard label="Treatment Status" value={`${singleSummary.completedCount} done`} sub={`${singleSummary.inProgressCount} in-progress · ${singleSummary.plannedCount} planned`} />
              <StatCard label="Teeth Treated" value={singleSummary.teeth.length} sub={singleSummary.teeth.join(", ") || "None noted"} />
              <StatCard label="Clinical Total" value={formatINR(singleSummary.totalCost)} sub={singleSummary.nextFollowUp ? `Follow-up: ${singleSummary.nextFollowUp}` : "No follow-up pending"} accent />
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="card p-4">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-black uppercase tracking-wide text-slate-500"><Stethoscope size={15} className="text-[var(--p1)]" /> Summarized Diagnoses</h3>
              {singleSummary.diagnoses.length === 0 ? <p className="text-sm text-slate-400">No diagnoses recorded.</p> : (
                <ul className="list-disc space-y-1 pl-5 text-sm">{singleSummary.diagnoses.map((d) => <li key={d}>{d}</li>)}</ul>
              )}
            </div>
            <div className="card p-4">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-black uppercase tracking-wide text-slate-500"><FileText size={15} className="text-[var(--p1)]" /> Procedures Performed</h3>
              {singleSummary.treatments.length === 0 ? <p className="text-sm text-slate-400">No procedures recorded.</p> : (
                <div className="flex flex-wrap gap-1.5">{singleSummary.treatments.map((t) => <span key={t} className="badge grad-soft text-slate-700 dark:text-slate-200">{t}</span>)}</div>
              )}
            </div>
            <div className="card p-4">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-black uppercase tracking-wide text-slate-500"><Pill size={15} className="text-[var(--p1)]" /> Medications Prescribed</h3>
              {singleSummary.prescriptions.length === 0 ? <p className="text-sm text-slate-400">No prescriptions recorded.</p> : (
                <ul className="space-y-1.5 text-xs">{singleSummary.prescriptions.map((rx, i) => <li key={i} className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60"><b>{fmtDate(rx.date)} ({rx.treatment}):</b> {rx.text}</li>)}</ul>
              )}
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-3 dark:border-slate-800">
              <h3 className="font-bold">Consolidated Visit-by-Visit Timeline</h3>
            </div>
            <div className="table-wrap !rounded-none !border-0">
              <table className="min-w-[680px]">
                <thead>
                  <tr><th>Visit Date</th><th>Procedure</th><th>Tooth</th><th>Complaint / Diagnosis</th><th>Progress Note</th><th>Status</th><th>Cost</th></tr>
                </thead>
                <tbody>
                  {singleSummary.timeline.length === 0 && (
                    <tr><td colSpan={7} className="py-10 text-center text-slate-400">No clinical entries recorded yet.</td></tr>
                  )}
                  {singleSummary.timeline.flatMap((g) =>
                    g.entries.map((e) => (
                      <tr key={e.id}>
                        <td className="whitespace-nowrap font-semibold">{fmtDate(g.date)}</td>
                        <td className="font-bold">{e.treatmentName || "Procedure"}</td>
                        <td>{e.toothNumbers || "-"}</td>
                        <td>{[e.chiefComplaint, e.diagnosis].filter(Boolean).join(" / ") || "-"}</td>
                        <td className="max-w-xs">{e.procedureNotes || "-"}</td>
                        <td><Badge value={e.status} /></td>
                        <td className="font-semibold">{formatINR(e.cost)}</td>
                      </tr>
                    )),
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="grad flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-white">
            <p className="font-bold">All Dates Summarized Progress Notes — By Patient</p>
            <p className="text-xs text-white/80">Select a patient above or click View Summary for their complete consolidated progress note.</p>
          </div>
          <div className="table-wrap !rounded-none !border-0">
            <table className="min-w-[740px]">
              <thead>
                <tr><th>Patient</th><th>Visits</th><th>First → Latest</th><th>Teeth Treated</th><th>Diagnoses</th><th>Procedures</th><th>Clinical Total</th><th></th></tr>
              </thead>
              <tbody>
                {patientSummaries.length === 0 && (
                  <tr><td colSpan={8} className="py-10 text-center text-slate-400">{loading ? "Loading…" : "No clinical progress notes found"}</td></tr>
                )}
                {patientSummaries.map((s) => (
                  <tr key={s.patientId}>
                    <td>
                      <p className="font-bold">{s.patientName}</p>
                      <p className="font-mono text-xs text-slate-400">{s.patientCode}</p>
                    </td>
                    <td><b>{s.totalVisits}</b> date(s) · {s.totalProcedures} proc</td>
                    <td className="whitespace-nowrap text-xs">{s.firstVisit ? `${fmtDate(s.firstVisit)} → ${fmtDate(s.lastVisit)}` : "-"}</td>
                    <td className="text-xs">{s.teeth.join(", ") || "-"}</td>
                    <td className="max-w-[200px] text-xs">{s.diagnoses.join("; ") || "-"}</td>
                    <td className="max-w-[220px] text-xs">{s.treatments.join("; ") || "-"}</td>
                    <td className="font-bold">{formatINR(s.totalCost)}</td>
                    <td className="text-right">
                      <button type="button" className="btn-primary !px-3 !py-1.5 text-xs" onClick={() => setPatientId(String(s.patientId))}>
                        Open Full Summary
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
