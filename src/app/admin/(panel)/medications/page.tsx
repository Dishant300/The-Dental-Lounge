"use client";

import { useState } from "react";
import { GitMerge, Pill, ShieldAlert } from "lucide-react";
import { ResourcePage } from "@/components/admin/ResourcePage";

const TABS = [
  { id: "meds", label: "Medicine List", icon: Pill },
  { id: "map", label: "Treatment ↔ Medicine Mapping", icon: GitMerge },
  { id: "rules", label: "Allergy & Interaction Rules", icon: ShieldAlert },
] as const;

export default function MedicationsPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("meds");
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.id} className={`btn !rounded-full ${tab === t.id ? "grad text-white" : "btn-ghost"}`} onClick={() => setTab(t.id)}><t.icon size={16} /> {t.label}</button>
        ))}
      </div>
      {tab === "meds" && (
        <ResourcePage
          resource="medications"
          module="medications"
          title="Medicine List"
          subtitle="Your clinic's medicines with default directions. Add your own custom medicines here — they appear in the prescription builder."
          createLabel="Add Medicine"
          filters={[{ key: "isActive", label: "Status", options: [{ value: "true", label: "Active" }, { value: "false", label: "Inactive" }] }]}
          fields={[
            { key: "name", label: "Medicine Name", required: true, render: (r) => <span className="font-semibold">{String(r.form ?? "")} {String(r.name)} {String(r.strength ?? "")}</span> },
            { key: "genericName", label: "Generic Name" },
            { key: "drugClass", label: "Drug Class", placeholder: "e.g. NSAID, Penicillin antibiotic" },
            { key: "form", label: "Form", type: "select", options: ["Tab.", "Cap.", "Syp.", "Liq.", "Gel", "Inj.", "Oint."], default: "Tab.", hideInTable: true },
            { key: "strength", label: "Strength", placeholder: "e.g. 500mg", hideInTable: true },
            { key: "dosage", label: "Default Dose", placeholder: "e.g. 1 tablet" },
            { key: "frequency", label: "Frequency", placeholder: "e.g. twice a day" },
            { key: "duration", label: "Duration", placeholder: "e.g. 5 days" },
            { key: "instructions", label: "Instructions", placeholder: "e.g. after food", hideInTable: true },
            { key: "isActive", label: "Active", type: "boolean", default: true },
          ]}
        />
      )}
      {tab === "map" && (
        <ResourcePage
          resource="treatment-medications"
          module="medications"
          title="Treatment ↔ Medicine Mapping"
          subtitle="Medicines listed here are filled into the prescription automatically when that treatment is chosen in EMR."
          createLabel="Map Medicine"
          lookups={{
            treatments: { resource: "treatments", label: (r) => String(r.name) },
            medications: { resource: "medications", label: (r) => `${r.name} ${r.strength ?? ""}`.trim() },
          }}
          onFieldChange={(key, value, _form, rows) => {
            if (key !== "medicationId") return;
            const m = rows.medications?.find((x) => x.id === Number(value));
            return m ? { dosage: m.dosage ?? "", frequency: m.frequency ?? "", duration: m.duration ?? "", instructions: m.instructions ?? "" } : undefined;
          }}
          fields={[
            { key: "treatmentId", label: "Treatment", type: "select", lookup: "treatments", required: true },
            { key: "medicationId", label: "Medicine", type: "select", lookup: "medications", required: true },
            { key: "dosage", label: "Dose" },
            { key: "frequency", label: "Frequency" },
            { key: "duration", label: "Duration" },
            { key: "instructions", label: "Instructions" },
          ]}
        />
      )}
      {tab === "rules" && (
        <ResourcePage
          resource="drug-interactions"
          module="medications"
          title="Allergy & Interaction Rules"
          subtitle="Drug–drug: both items are medicines, generics or drug classes. Allergy–drug: Item A is the allergy word on the patient record, Item B is the medicine, generic or class to warn about."
          createLabel="Add Rule"
          filters={[{ key: "type", label: "Type", options: ["drug-drug", "allergy-drug"] }, { key: "severity", label: "Severity", options: ["major", "moderate", "minor"] }]}
          fields={[
            { key: "type", label: "Type", type: "select", options: ["drug-drug", "allergy-drug"], default: "drug-drug", required: true, badge: true },
            { key: "severity", label: "Severity", type: "select", options: ["major", "moderate", "minor"], default: "moderate", badge: true },
            { key: "itemA", label: "Item A (drug / allergy)", required: true },
            { key: "itemB", label: "Item B (drug / class)", required: true },
            { key: "description", label: "Warning Text", type: "textarea" },
          ]}
        />
      )}
    </div>
  );
}
