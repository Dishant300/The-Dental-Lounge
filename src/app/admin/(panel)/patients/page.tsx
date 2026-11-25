"use client";

import Link from "next/link";
import { FolderOpen } from "lucide-react";
import { ResourcePage } from "@/components/admin/ResourcePage";
import { SendNotification } from "@/components/admin/SendNotification";
import { ageFromDob } from "@/lib/utils";

export default function PatientsPage() {
  return (
    <ResourcePage
      resource="patients"
      module="patients"
      title="Patients"
      subtitle="Patient master records. Click the folder icon to open the full EMR profile."
      dateFilter
      onFieldChange={(key, value) => (key === "dob" ? { age: ageFromDob(value) ?? "" } : undefined)}
      filters={[
        { key: "gender", label: "Gender", options: ["male", "female", "other"] },
        { key: "source", label: "Source", options: ["walk-in", "online", "referral"] },
      ]}
      fields={[
        { key: "patientCode", label: "Patient ID", placeholder: "Auto-generated", render: (r) => <span className="font-mono text-xs font-bold">{String(r.patientCode ?? "")}</span> },
        { key: "firstName", label: "First Name", required: true },
        { key: "lastName", label: "Last Name" },
        { key: "phone", label: "Phone", type: "tel" },
        { key: "email", label: "Email", type: "email" },
        { key: "gender", label: "Gender", type: "select", options: ["male", "female", "other"] },
        { key: "dob", label: "Date of Birth", type: "date", hideInTable: true },
        { key: "age", label: "Age (auto-calculated from date of birth)", type: "number", render: (r) => ageFromDob(r.dob) ?? (r.age as number | null) ?? "-" },
        { key: "bloodGroup", label: "Blood Group", type: "select", options: ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"], hideInTable: true },
        { key: "city", label: "City" },
        { key: "address", label: "Address", type: "textarea", hideInTable: true },
        { key: "allergies", label: "Allergies", type: "textarea", hideInTable: true },
        { key: "medicalHistory", label: "Medical History", type: "textarea", hideInTable: true },
        { key: "source", label: "Source", type: "select", options: ["walk-in", "online", "referral"], default: "walk-in", badge: true },
        { key: "notes", label: "Notes", type: "textarea", hideInTable: true },
      ]}
      rowActions={(r) => (
        <>
          <Link href={`/admin/patients/${r.id}`} title="Open EMR profile" className="rounded-lg p-1.5 text-[var(--p2)] hover:bg-slate-100 dark:text-[var(--p1)] dark:hover:bg-slate-800"><FolderOpen size={16} /></Link>
          <SendNotification type="custom" patientId={r.id} recipientEmail={r.email as string} recipientPhone={r.phone as string} compact />
        </>
      )}
    />
  );
}
