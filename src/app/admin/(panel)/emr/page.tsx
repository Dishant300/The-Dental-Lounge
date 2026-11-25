"use client";

import { useState } from "react";
import { CalendarDays, ClipboardList, FileStack } from "lucide-react";
import { ResourcePage } from "@/components/admin/ResourcePage";
import { ProgressNotesView } from "@/components/admin/ProgressNotesView";
import { useAdmin } from "@/components/admin/context";
import { RxBuilder } from "@/components/admin/RxBuilder";
import { todayStr } from "@/lib/utils";
import { closeAppointmentWhatsApp, reserveAppointmentWhatsApp, sendAppointmentWhatsApp, type WhatsAppReservation } from "@/components/admin/appointment-whatsapp";

const TABS = [
  { id: "records", label: "Clinical Records", icon: ClipboardList },
  { id: "date-wise", label: "Visit Date-wise Progress Note", icon: CalendarDays },
  { id: "all-summary", label: "All Dates Summarized Progress Note", icon: FileStack },
] as const;

export default function EmrPage() {
  const { clinic, toast, openWhatsAppModal } = useAdmin();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("records");

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`btn !rounded-full ${tab === t.id ? "grad text-white" : "btn-ghost"}`}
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
        { key: "date", label: "Date", type: "date", required: true, default: () => todayStr() },
        { key: "patientId", label: "Patient", type: "select", lookup: "patients", required: true },
        { key: "treatmentId", label: "Treatment (catalog)", type: "select", lookup: "treatments", hideInTable: true },
        { key: "treatmentName", label: "Procedure", required: true },
        { key: "toothNumbers", label: "Tooth No(s)", placeholder: "e.g. 16, 26 (FDI)" },
        { key: "chiefComplaint", label: "Chief Complaint", hideInTable: true },
        { key: "diagnosis", label: "Diagnosis" },
        { key: "procedureNotes", label: "Procedure Notes", type: "textarea", hideInTable: true },
        { key: "prescription", label: "Prescription (Rx) — with allergy & interaction alerts", type: "textarea", hideInTable: true, renderInput: (v, set, form) => <RxBuilder value={String(v ?? "")} onChange={set} patientId={form.patientId} treatmentId={form.treatmentId} /> },
        { key: "cost", label: "Cost", type: "money" },
        { key: "status", label: "Status", type: "select", options: ["planned", "in-progress", "completed"], default: "completed", badge: true },
        { key: "followUpDate", label: "Follow-up date — schedules an appointment", type: "date", placeholder: "Choose date to auto-schedule" },
        { key: "followUpTime", label: "Follow-up time", type: "time", default: "10:00", hideInTable: true },
        { key: "dentist", label: "Dentist", default: clinic.doctor, hideInTable: true },
      ]}
        />
      )}
    </div>
  );
}
