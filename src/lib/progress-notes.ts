import { ageFromDob, formatINR } from "@/lib/utils";

export type ProgressRecord = {
  id: number;
  patientId: number;
  date: string;
  treatmentName?: string | null;
  toothNumbers?: string | null;
  chiefComplaint?: string | null;
  diagnosis?: string | null;
  procedureNotes?: string | null;
  prescription?: string | null;
  dentist?: string | null;
  status?: string | null;
  cost?: number | null;
  followUpDate?: string | null;
  followUpTime?: string | null;
};

export type ProgressPatient = {
  id: number;
  patientCode?: string | null;
  firstName: string;
  lastName?: string | null;
  phone?: string | null;
  email?: string | null;
  gender?: string | null;
  dob?: string | null;
  age?: number | null;
  bloodGroup?: string | null;
  allergies?: string | null;
  medicalHistory?: string | null;
};

export type VisitDateGroup = {
  date: string;
  entries: ProgressRecord[];
  teeth: string[];
  treatments: string[];
  diagnoses: string[];
  dentists: string[];
  totalCost: number;
  followUps: string[];
};

export type AllDatesSummary = {
  patientId: number;
  patientName: string;
  patientCode: string;
  phone: string;
  email: string;
  visitDates: string[];
  firstVisit: string | null;
  lastVisit: string | null;
  totalVisits: number;
  totalProcedures: number;
  completedCount: number;
  inProgressCount: number;
  plannedCount: number;
  teeth: string[];
  treatments: string[];
  diagnoses: string[];
  complaints: string[];
  prescriptions: { date: string; treatment: string; text: string }[];
  timeline: VisitDateGroup[];
  nextFollowUp: string | null;
  totalCost: number;
};

export function patientFullName(p?: ProgressPatient | null, fallbackId?: number) {
  if (!p) return fallbackId ? `Patient #${fallbackId}` : "Unknown Patient";
  return `${p.firstName} ${p.lastName ?? ""}`.trim();
}

export function formatVisitDate(dateStr: string) {
  if (!dateStr) return "-";
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
}

function splitTeeth(v?: string | null) {
  return String(v ?? "")
    .split(/[,\s;]+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

function uniqueStrings(list: (string | null | undefined)[]) {
  return Array.from(new Set(list.map((x) => String(x ?? "").trim()).filter(Boolean)));
}

export function groupByVisitDate(records: ProgressRecord[], order: "asc" | "desc" = "desc"): VisitDateGroup[] {
  const byDate = new Map<string, ProgressRecord[]>();
  for (const r of records) {
    const key = String(r.date ?? "").slice(0, 10) || "Unknown";
    const arr = byDate.get(key) ?? [];
    arr.push(r);
    byDate.set(key, arr);
  }
  const dates = Array.from(byDate.keys()).sort((a, b) => (order === "asc" ? a.localeCompare(b) : b.localeCompare(a)));
  return dates.map((date) => {
    const entries = (byDate.get(date) ?? []).slice().sort((a, b) => a.id - b.id);
    return {
      date,
      entries,
      teeth: uniqueStrings(entries.flatMap((e) => splitTeeth(e.toothNumbers))),
      treatments: uniqueStrings(entries.map((e) => e.treatmentName)),
      diagnoses: uniqueStrings(entries.map((e) => e.diagnosis)),
      dentists: uniqueStrings(entries.map((e) => e.dentist)),
      totalCost: entries.reduce((sum, e) => sum + (Number(e.cost) || 0), 0),
      followUps: uniqueStrings(entries.map((e) => (e.followUpDate ? `${e.followUpDate}${e.followUpTime ? ` ${e.followUpTime}` : ""}` : ""))),
    };
  });
}

export function summarizeAllDatesForPatient(
  patient: ProgressPatient | null | undefined,
  records: ProgressRecord[],
  patientIdFallback?: number,
): AllDatesSummary {
  const sorted = records.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.id - b.id);
  const timeline = groupByVisitDate(sorted, "asc");
  const visitDates = timeline.map((g) => g.date);
  const today = new Date().toISOString().slice(0, 10);
  const futureFollowUps = sorted
    .map((r) => (r.followUpDate ? `${r.followUpDate}${r.followUpTime ? ` ${r.followUpTime}` : ""}` : ""))
    .filter((f) => f && f.slice(0, 10) >= today)
    .sort();
  const anyFollowUps = sorted
    .map((r) => (r.followUpDate ? `${r.followUpDate}${r.followUpTime ? ` ${r.followUpTime}` : ""}` : ""))
    .filter(Boolean)
    .sort();

  return {
    patientId: patient?.id ?? patientIdFallback ?? 0,
    patientName: patientFullName(patient, patientIdFallback),
    patientCode: patient?.patientCode ?? (patientIdFallback ? `#${patientIdFallback}` : "-"),
    phone: patient?.phone ?? "",
    email: patient?.email ?? "",
    visitDates,
    firstVisit: visitDates[0] ?? null,
    lastVisit: visitDates[visitDates.length - 1] ?? null,
    totalVisits: visitDates.length,
    totalProcedures: sorted.length,
    completedCount: sorted.filter((r) => r.status === "completed").length,
    inProgressCount: sorted.filter((r) => r.status === "in-progress").length,
    plannedCount: sorted.filter((r) => r.status === "planned").length,
    teeth: uniqueStrings(sorted.flatMap((r) => splitTeeth(r.toothNumbers))),
    treatments: uniqueStrings(sorted.map((r) => r.treatmentName)),
    diagnoses: uniqueStrings(sorted.map((r) => r.diagnosis)),
    complaints: uniqueStrings(sorted.map((r) => r.chiefComplaint)),
    prescriptions: sorted
      .filter((r) => r.prescription && r.prescription.trim())
      .map((r) => ({ date: r.date, treatment: String(r.treatmentName || "Consultation"), text: r.prescription!.trim() })),
    timeline,
    nextFollowUp: futureFollowUps[0] ?? anyFollowUps[anyFollowUps.length - 1] ?? null,
    totalCost: sorted.reduce((s, r) => s + (Number(r.cost) || 0), 0),
  };
}

export function buildDateWiseNoteText(
  groups: VisitDateGroup[],
  patientMap: Map<number, ProgressPatient>,
  clinicName: string,
  patientLabel?: string,
) {
  const header = [
    `${clinicName} — Visit Date-wise Progress Note`,
    patientLabel ? `Patient: ${patientLabel}` : "Scope: All Selected Patients",
    `Generated: ${new Date().toLocaleDateString("en-IN")}`,
    "",
  ];
  const body = groups.flatMap((g) => {
    const lines = [`=== ${formatVisitDate(g.date)} (${g.entries.length} entry/entries · ${formatINR(g.totalCost)}) ===`];
    for (const e of g.entries) {
      const p = patientMap.get(e.patientId);
      const who = !patientLabel ? `${patientFullName(p, e.patientId)} · ` : "";
      lines.push(`• ${who}${e.treatmentName || "Procedure"}${e.toothNumbers ? ` [Tooth: ${e.toothNumbers}]` : ""} (${e.status || "completed"})`);
      if (e.chiefComplaint) lines.push(`  Chief Complaint: ${e.chiefComplaint}`);
      if (e.diagnosis) lines.push(`  Diagnosis: ${e.diagnosis}`);
      if (e.procedureNotes) lines.push(`  Progress / Procedure Note: ${e.procedureNotes}`);
      if (e.prescription) lines.push(`  Rx: ${e.prescription.replace(/\n+/g, "; ")}`);
      if (e.followUpDate) lines.push(`  Follow-up: ${e.followUpDate}${e.followUpTime ? ` ${e.followUpTime}` : ""}`);
      if (e.dentist) lines.push(`  Dentist: ${e.dentist}`);
    }
    lines.push("");
    return lines;
  });
  return [...header, ...body].join("\n").trim();
}

export function buildAllDatesSummaryText(summary: AllDatesSummary, patient: ProgressPatient | null | undefined, clinicName: string) {
  const age = ageFromDob(patient?.dob) ?? patient?.age;
  const lines = [
    `${clinicName} — All Dates Summarized Progress Note`,
    `Patient: ${summary.patientName} (${summary.patientCode})${age != null ? ` · ${age} yrs` : ""}${patient?.gender ? ` · ${patient.gender}` : ""}`,
    patient?.allergies ? `Allergies: ${patient.allergies}` : "",
    patient?.medicalHistory ? `Medical History: ${patient.medicalHistory}` : "",
    `Visit Span: ${summary.firstVisit ? `${summary.firstVisit} to ${summary.lastVisit}` : "No visits"} (${summary.totalVisits} visit date(s), ${summary.totalProcedures} procedure(s))`,
    `Teeth Treated: ${summary.teeth.length ? summary.teeth.join(", ") : "-"}`,
    `Diagnoses: ${summary.diagnoses.length ? summary.diagnoses.join("; ") : "-"}`,
    `Procedures Performed: ${summary.treatments.length ? summary.treatments.join("; ") : "-"}`,
    `Total Clinical Cost: ${formatINR(summary.totalCost)}`,
    summary.nextFollowUp ? `Next / Latest Follow-up: ${summary.nextFollowUp}` : "",
    "",
    "--- Chronological Visit Summary ---",
  ].filter((x) => x !== "");

  for (const g of summary.timeline) {
    lines.push(`${formatVisitDate(g.date)}:`);
    for (const e of g.entries) {
      const bits = [
        e.treatmentName || "Procedure",
        e.toothNumbers ? `Tooth ${e.toothNumbers}` : "",
        e.diagnosis ? `Dx: ${e.diagnosis}` : "",
        e.procedureNotes ? `Note: ${e.procedureNotes}` : "",
        e.status ? `[${e.status}]` : "",
      ].filter(Boolean);
      lines.push(`  - ${bits.join(" | ")}`);
      if (e.prescription) lines.push(`    Rx: ${e.prescription.replace(/\n+/g, "; ")}`);
    }
  }
  return lines.join("\n");
}
