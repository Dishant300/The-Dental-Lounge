"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, FileSignature, Link2 } from "lucide-react";
import { ResourcePage, type Row } from "@/components/admin/ResourcePage";
import { api, useAdmin } from "@/components/admin/context";
import { todayStr } from "@/lib/utils";

type Template = { id: number; title: string; body: string; category: string | null };
type Patient = { id: number; firstName: string; lastName: string | null; phone: string | null };

export default function ConsentsPage() {
  const { toast, clinic } = useAdmin();
  const [tab, setTab] = useState<"consents" | "templates">("consents");
  const [templates, setTemplates] = useState<Template[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  useEffect(() => {
    api<{ data: Template[] }>("/api/consent-templates?limit=200").then((d) => setTemplates(d.data)).catch(() => {});
    api<{ data: Patient[] }>("/api/patients?limit=2000").then((d) => setPatients(d.data)).catch(() => {});
  }, []);

  const fill = (body: string, patientId: unknown, tooth: unknown, procedure = "the proposed dental procedure") => {
    const p = patients.find((x) => x.id === Number(patientId));
    return body
      .replace(/{{patient_name}}/g, p ? `${p.firstName} ${p.lastName ?? ""}`.trim() : "____________")
      .replace(/{{doctor}}/g, clinic.doctor)
      .replace(/{{doctor_degree}}/g, clinic.doctorDegree || "")
      .replace(/{{doctor_title}}/g, clinic.doctorTitle || "")
      .replace(/{{clinic}}/g, clinic.name)
      .replace(/{{clinic_address}}/g, clinic.address)
      .replace(/{{procedure}}/g, procedure)
      .replace(/{{tooth}}/g, String(tooth || "____"))
      .replace(/{{date}}/g, todayStr());
  };

  const copyLink = (r: Row) => {
    const url = `${window.location.origin}/consent/${r.id}`;
    navigator.clipboard?.writeText(url);
    toast("Signing link copied — share with patient");
  };

  return (
    <div>
      <div className="mb-4 flex gap-2">
        <button className={`btn ${tab === "consents" ? "grad text-white" : "btn-ghost"}`} onClick={() => setTab("consents")}><FileSignature size={16} /> Patient Consents</button>
        <button className={`btn ${tab === "templates" ? "grad text-white" : "btn-ghost"}`} onClick={() => setTab("templates")}>Consent Templates</button>
      </div>

      {tab === "templates" ? (
        <ResourcePage
          resource="consent-templates"
          module="consents"
          title="Consent Templates"
          subtitle="Use placeholders: {{patient_name}}, {{doctor}}, {{clinic}}, {{tooth}}, {{date}}"
          fields={[
            { key: "title", label: "Title", required: true },
            { key: "category", label: "Category" },
            { key: "body", label: "Consent Text", type: "textarea", required: true, hideInTable: true },
            { key: "isActive", label: "Active", type: "boolean", default: true },
          ]}
        />
      ) : (
        <ResourcePage
          resource="patient-consents"
          module="consents"
          title="Patient Consent Forms"
          subtitle="Generate a consent from a template, then let the patient sign on this device or via a shared link."
          dateFilter
          createLabel="New Consent"
          filters={[{ key: "status", label: "Status", options: ["pending", "signed"] }]}
          lookups={{ patients: { resource: "patients", label: (r) => `${r.firstName} ${r.lastName ?? ""}`.trim(), sub: (r) => String(r.phone ?? "") } }}
          fields={[
            { key: "patientId", label: "Patient", type: "select", lookup: "patients", required: true },
            {
              key: "templateId",
              label: "Template",
              type: "select",
              options: templates.map((t) => ({ value: t.id, label: t.title })),
              hideInTable: true,
            },
            { key: "tooth", label: "Tooth / Site (for placeholder)", hideInTable: true },
            {
              key: "title",
              label: "Title",
              required: true,
              renderInput: (v, set, form) => (
                <div className="flex gap-2">
                  <input className="input" value={String(v ?? "")} onChange={(e) => set(e.target.value)} />
                  <button type="button" className="btn-ghost whitespace-nowrap text-xs" onClick={() => {
                    const t = templates.find((x) => x.id === Number(form.templateId));
                    if (!t) return toast("Select a template first", "err");
                    set(t.title);
                  }}>Use template title</button>
                </div>
              ),
            },
            {
              key: "content",
              label: "Consent Content",
              type: "textarea",
              required: true,
              hideInTable: true,
              renderInput: (v, set, form) => (
                <div>
                  <div className="mb-1 flex justify-end">
                    <button type="button" className="text-xs font-bold text-[var(--p2)] dark:text-[var(--p1)]" onClick={() => {
                      const t = templates.find((x) => x.id === Number(form.templateId));
                      if (!t) return toast("Select a template first", "err");
                      set(fill(t.body, form.patientId, form.tooth, t.title));
                    }}>↻ Generate from template</button>
                  </div>
                  <textarea id="consent-content" className="input" rows={10} value={String(v ?? "")} onChange={(e) => set(e.target.value)} />
                </div>
              ),
            },
            { key: "status", label: "Status", badge: true, hideInForm: true },
            { key: "signedBy", label: "Signed By", hideInForm: true },
            { key: "signedAt", label: "Signed At", hideInForm: true, render: (r) => (r.signedAt ? new Date(String(r.signedAt)).toLocaleString("en-IN") : "-") },
          ]}
          onBeforeSave={(f) => { const c = { ...f }; delete c.tooth; return c; }}
          rowActions={(r) => (
            <>
              <Link href={`/consent/${r.id}`} target="_blank" title="Open / Sign" className="rounded-lg p-1.5 text-[var(--p2)] hover:bg-slate-100 dark:text-[var(--p1)] dark:hover:bg-slate-800"><ExternalLink size={16} /></Link>
              <button title="Copy signing link" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => copyLink(r)}><Link2 size={16} /></button>
            </>
          )}
        />
      )}
    </div>
  );
}
