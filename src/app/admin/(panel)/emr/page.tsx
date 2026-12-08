"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, ClipboardList, FileStack, Stethoscope, X } from "lucide-react";
import { ResourcePage } from "@/components/admin/ResourcePage";
import { ProgressNotesView } from "@/components/admin/ProgressNotesView";
import { api, useAdmin } from "@/components/admin/context";
import { RxBuilder } from "@/components/admin/RxBuilder";
import { DentistSelect } from "@/components/admin/DentistSelect";
import { DictationField, ScribePanel } from "@/components/admin/Scribe";
import { todayStr } from "@/lib/utils";
import { closeAppointmentWhatsApp, reserveAppointmentWhatsApp, sendAppointmentWhatsApp, type WhatsAppReservation } from "@/components/admin/appointment-whatsapp";

const TABS = [
  { id: "records", label: "Clinical Records", icon: ClipboardList },
  { id: "date-wise", label: "Visit Date-wise Progress Note", icon: CalendarDays },
  { id: "all-summary", label: "All Dates Summarized Progress Note", icon: FileStack },
] as const;

type ApptContext = {
  id: number;
  patientId: number | null;
  patientName: string;
  date: string;
  time: string;
  treatmentType: string;
  dentist: string;
  notes: string;
};

export default function EmrPage() {
  const { clinic, toast, openWhatsAppModal } = useAdmin();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("records");
  const [appt, setAppt] = useState<ApptContext | null>(null);
  const [showAll, setShowAll] = useState(false);

  // Opened from an appointment's ⋮ menu: /admin/emr?appointment=<id>
  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get("appointment"));
    if (!id) return;
    api<Record<string, unknown>>(`/api/appointments/${id}`)
      .then((a) => {
        const ctx: ApptContext = {
          id,
          patientId: a.patientId ? Number(a.patientId) : null,
          patientName: String(a.patientName ?? ""),
          date: String(a.date ?? todayStr()),
          time: String(a.time ?? ""),
          treatmentType: String(a.treatmentType ?? ""),
          dentist: String(a.dentist ?? ""),
          notes: String(a.notes ?? ""),
        };
        setAppt(ctx);
        if (!ctx.patientId) toast(`${ctx.patientName} isn't linked to a patient record yet — search or add the patient in the form`, "err");
      })
      .catch((e) => toast((e as Error).message, "err"));
  }, [toast]);

  const autoCreate = useMemo(
    () =>
      appt
        ? {
            key: `appt-${appt.id}`,
            values: {
              appointmentId: appt.id,
              patientId: appt.patientId ?? "",
              date: appt.date,
              treatmentName: appt.treatmentType,
              chiefComplaint: appt.notes,
              dentist: appt.dentist || clinic.doctor,
            },
          }
        : null,
    [appt, clinic.doctor],
  );
  const clearAppt = () => {
    setAppt(null);
    setShowAll(false);
    window.history.replaceState(null, "", "/admin/emr");
  };

  return (
    <div>
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`btn shrink-0 !rounded-full whitespace-nowrap ${tab === t.id ? "grad text-white" : "btn-ghost"}`}
          >
            <t.icon size={16} /> {t.label}
          </button>
        ))}
      </div>

      {tab === "date-wise" ? (
        <ProgressNotesView mode="date-wise" />
      ) : tab === "all-summary" ? (
        <ProgressNotesView mode="all-summary" />
      ) : (
        <ResourcePage
      autoCreate={autoCreate}
      fixedFilters={appt?.patientId && !showAll ? { patientId: String(appt.patientId) } : undefined}
      banner={
        appt ? (
          <div className="grad-soft mb-4 flex flex-col gap-3 rounded-2xl border border-[var(--p1)]/30 p-4 text-sm sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-start gap-3">
              <span className="grad grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white"><Stethoscope size={18} /></span>
              <div className="min-w-0">
                <p className="font-bold text-slate-900 dark:text-white">EMR for {appt.patientName || "appointment"} · {appt.date}{appt.time && ` at ${appt.time}`}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {appt.treatmentType || "Appointment"} — {appt.patientId ? (showAll ? "showing all patients' records" : "showing this patient's earlier progress notes") : "patient not linked yet"}. Add a new entry to record today&apos;s progress.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 sm:ml-auto sm:shrink-0">
              {appt.patientId && (
                <>
                  <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={() => setShowAll((v) => !v)}>{showAll ? "This patient only" : "All patients"}</button>
                  <Link href={`/admin/patients/${appt.patientId}`} className="btn-ghost !py-1.5 text-xs">Patient profile</Link>
                </>
              )}
              <Link href="/admin/appointments" className="btn-ghost !py-1.5 text-xs">Back to appointments</Link>
              <button type="button" aria-label="Close appointment context" className="btn-ghost !px-2 !py-1.5" onClick={clearAppt}><X size={14} /></button>
            </div>
          </div>
        ) : null
      }
      resource="treatment-records"
      module="emr"
      title="EMR – Clinical Records"
      subtitle="Choose a follow-up date and save to auto-schedule a pending appointment (default 10:00 AM); changing the date updates it, clearing it cancels it. Treatment mappings fill the Rx; allergy and interaction alerts appear as you write."
      dateFilter
      createLabel="New Clinical Entry"
      onFieldChange={(key, value, form, rows) => {
        if (key !== "treatmentId") return;
        const t = rows.treatments?.find((x) => x.id === Number(value));
        return t ? { treatmentName: String(t.name), cost: form.cost ? form.cost : t.price } : undefined;
      }}
      onSaveStart={(form, editing) => {
        const nextFollowUp = form.followUpDate ? String(form.followUpDate) : "";
        const prevFollowUp = editing?.followUpDate ? String(editing.followUpDate) : "";
        if (!nextFollowUp || nextFollowUp === prevFollowUp && String(form.followUpTime ?? "10:00") === String(editing?.followUpTime ?? "10:00")) return null;
        return {
          purpose: editing?.followUpAppointmentId ? ("rescheduled" as const) : ("scheduled" as const),
          reservation: reserveAppointmentWhatsApp("", clinic.doctorWhatsapp || clinic.whatsapp, editing?.followUpAppointmentId ? "rescheduled" : "scheduled"),
        };
      }}
      onSaveComplete={(result, _form, _editing, context) => {
        if (!context || !result.followUpAppointmentId) {
          if (context) closeAppointmentWhatsApp((context as { reservation: WhatsAppReservation }).reservation);
          return;
        }
        const c = context as { purpose: "scheduled" | "rescheduled"; reservation: WhatsAppReservation };
        return sendAppointmentWhatsApp(Number(result.followUpAppointmentId), c.purpose, c.reservation, toast, openWhatsAppModal);
      }}
      onSaveFailure={(context) => {
        if (context) closeAppointmentWhatsApp((context as { reservation: WhatsAppReservation }).reservation);
      }}
      filters={[{ key: "status", label: "Status", options: ["planned", "in-progress", "completed"] }]}
      lookups={{
        patients: { resource: "patients", label: (r) => `${r.firstName} ${r.lastName ?? ""}`.trim(), sub: (r) => String(r.phone ?? "") },
        treatments: { resource: "treatments", label: (r) => String(r.name), sub: (r) => `₹${r.price}` },
      }}
      fields={[
        { key: "scribe", label: "Voice Scribe", type: "custom", span: 2, hideInTable: true, renderInput: (_v, _set, form, patch) => <ScribePanel form={form} onApply={patch} /> },
        { key: "date", label: "Date", type: "date", required: true, default: () => todayStr() },
        { key: "patientId", label: "Patient", type: "select", lookup: "patients", required: true },
        { key: "treatmentId", label: "Treatment (catalog)", type: "select", lookup: "treatments", hideInTable: true },
        { key: "treatmentName", label: "Procedure", required: true },
        { key: "toothNumbers", label: "Tooth No(s)", placeholder: "e.g. 16, 26 (FDI)" },
        { key: "chiefComplaint", label: "Chief Complaint", hideInTable: true, renderInput: (v, set) => <DictationField value={v} onChange={set} ariaLabel="Chief Complaint" /> },
        { key: "diagnosis", label: "Diagnosis", renderInput: (v, set) => <DictationField value={v} onChange={set} ariaLabel="Diagnosis" /> },
        { key: "procedureNotes", label: "Procedure Notes (progress note) — tap the mic to dictate", type: "textarea", hideInTable: true, renderInput: (v, set) => <DictationField value={v} onChange={set} multiline rows={4} ariaLabel="Procedure Notes" placeholder="Type or dictate what was done this visit…" /> },
        { key: "prescription", label: "Prescription (Rx) — with allergy & interaction alerts", type: "textarea", hideInTable: true, renderInput: (v, set, form) => <RxBuilder value={String(v ?? "")} onChange={set} patientId={form.patientId} treatmentId={form.treatmentId} /> },
        { key: "cost", label: "Cost", type: "money" },
        { key: "status", label: "Status", type: "select", options: ["planned", "in-progress", "completed"], default: "completed", badge: true },
        { key: "followUpDate", label: "Follow-up date — schedules an appointment", type: "date", placeholder: "Choose date to auto-schedule" },
        { key: "followUpTime", label: "Follow-up time", type: "time", default: "10:00", hideInTable: true },
        { key: "dentist", label: "Dentist", default: clinic.doctor, renderInput: (v, set) => <DentistSelect value={v} onChange={set} /> },
      ]}
        />
      )}
    </div>
  );
}
