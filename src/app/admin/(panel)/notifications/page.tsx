"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Mail, Megaphone, MessageCircle, Send } from "lucide-react";
import { ResourcePage } from "@/components/admin/ResourcePage";
import { api, useAdmin } from "@/components/admin/context";
import { Modal } from "@/components/admin/ui";
import { PatientSearchField, type SearchPatient } from "@/components/admin/PatientSearchField";

type Patient = { id: number; firstName: string; lastName: string | null; phone: string | null; email: string | null };

const QUICK_TEMPLATES = [
  {
    label: "6-Month Dental Recall (EN+HI)",
    subject: "Time for your dental checkup",
    message:
      "Dear {{patient_name}} / नमस्ते {{patient_name}} जी,\n\nIt has been a while since your last dental visit! Routine checkups help keep teeth and gums healthy.\nनियमित दंत जांच आपके दाँतों और मसूड़ों को स्वस्थ रखती है।\n\n🏥 {{clinic_name}}\n👩‍⚕️ {{doctor}}\n📞 {{clinic_phone}}",
  },
  {
    label: "Appointment Reminder (Hindi)",
    subject: "अपॉइंटमेंट अनुस्मारक",
    message:
      "नमस्ते {{patient_name}} जी,\n\n{{clinic_name}} में आपकी दंत जांच / उपचार के लिए कृपया समय पर पधारें।\n👩‍⚕️ {{doctor}}\n📞 {{clinic_phone}}",
  },
  {
    label: "Post-Treatment Care (EN)",
    subject: "Care instructions from your dental clinic",
    message:
      "Dear {{patient_name}},\n\nWe hope you are recovering comfortably after your dental visit at {{clinic_name}}. Please contact {{clinic_phone}} if you have any pain, swelling or questions.\n\nWarm regards,\n{{doctor}}",
  },
];

export default function NotificationsPage() {
  const { toast, can, clinic } = useAdmin();
  const [open, setOpen] = useState(false);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [integrations, setIntegrations] = useState<{ email: boolean; whatsappApi: boolean } | null>(null);
  const [f, setF] = useState({ channel: "whatsapp", patientId: "", recipient: "", subject: "", message: "" });
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(0);

  useEffect(() => {
    api<{ data: Patient[] }>("/api/patients?limit=2000").then((d) => setPatients(d.data)).catch(() => {});
    api<{ integrations: { email: boolean; whatsappApi: boolean } }>("/api/settings").then((d) => setIntegrations(d.integrations)).catch(() => {});
  }, []);

  const switchCh = (channel: string) => {
    const p = patients.find((x) => x.id === Number(f.patientId));
    setF((s) => ({ ...s, channel, recipient: p ? (channel === "email" ? p.email ?? "" : p.phone ?? "") : s.recipient }));
  };

  const fillTemplate = (tpl: (typeof QUICK_TEMPLATES)[number]) => {
    const p = patients.find((x) => x.id === Number(f.patientId));
    const pname = p ? `${p.firstName} ${p.lastName ?? ""}`.trim() : "Valued Patient";
    const text = tpl.message
      .replaceAll("{{patient_name}}", pname)
      .replaceAll("{{clinic_name}}", clinic.name)
      .replaceAll("{{doctor}}", `${clinic.doctor}${clinic.doctorDegree ? ` (${clinic.doctorDegree})` : ""}`)
      .replaceAll("{{clinic_phone}}", clinic.phone);
    setF((s) => ({ ...s, subject: tpl.subject, message: text }));
  };

  async function send() {
    setBusy(true);
    try {
      const r = await api<{ status: string; link?: string }>("/api/notifications/send", { method: "POST", json: { ...f, type: "custom", patientId: f.patientId || undefined } });
      if (r.link) window.open(r.link, "_blank");
      toast(r.status === "sent" ? "Sent!" : r.status === "failed" ? "Failed – see log" : "Opened – press send to deliver", r.status === "failed" ? "err" : "ok");
      setOpen(false);
      setKey((k) => k + 1);
    } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  }

  return (
    <div>
      {integrations && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <div className={`card flex items-center gap-3 p-4 ${integrations.email ? "" : "border-amber-300"}`}>
            <Mail className="text-sky-500" />
            <div className="text-sm"><p className="font-bold">Email (SMTP)</p><p className="text-xs text-slate-500">{integrations.email ? "Connected – emails are delivered automatically" : "Not configured – set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM env vars. Until then, emails open in your mail app."}</p></div>
          </div>
          <div className={`card flex items-center gap-3 p-4 ${integrations.whatsappApi ? "" : "border-amber-300"}`}>
            <MessageCircle className="text-emerald-500" />
            <div className="text-sm"><p className="font-bold">WhatsApp</p><p className="text-xs text-slate-500">{integrations.whatsappApi ? "Cloud API connected – messages are delivered automatically" : "Manual mode – WhatsApp opens with a pre-filled message; press send. Set WHATSAPP_TOKEN & WHATSAPP_PHONE_NUMBER_ID for auto-send."}</p></div>
          </div>
        </div>
      )}
      <ResourcePage
        key={key}
        resource="notifications"
        module="notifications"
        title="Email & WhatsApp Log"
        subtitle="Every invoice, appointment, campaign and custom message sent to patients."
        dateFilter
        defaultDays="30"
        filters={[
          { key: "channel", label: "Channel", options: ["whatsapp", "email"] },
          { key: "type", label: "Type", options: ["appointment", "appointment-scheduled", "appointment-status", "appointment-online-doctor", "invoice", "campaign", "feedback", "custom"] },
          { key: "status", label: "Status", options: ["sent", "link", "simulated", "failed"] },
        ]}
        headerActions={
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/campaigns" className="btn-ghost"><Megaphone size={16} /> Festival Posters &amp; Bulk Campaigns</Link>
            {can("notifications", "create") && <button className="btn-primary" onClick={() => setOpen(true)}><Send size={16} /> Customize &amp; Send Message</button>}
          </div>
        }
        fields={[
          { key: "createdAt", label: "Sent", hideInForm: true, render: (r) => new Date(String(r.createdAt)).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) },
          { key: "channel", label: "Channel", badge: true },
          { key: "type", label: "Type", badge: true },
          { key: "recipient", label: "Recipient" },
          { key: "subject", label: "Subject" },
          { key: "message", label: "Message", type: "textarea" },
          { key: "status", label: "Status", badge: true },
          { key: "sentBy", label: "By" },
        ]}
        rowActions={(r) => r.link ? <a href={String(r.link)} target="_blank" rel="noreferrer" title="Open link" className="rounded-lg p-1.5 text-[var(--p2)] dark:text-[var(--p1)]"><ExternalLink size={16} /></a> : null}
      />
      <Modal open={open} onClose={() => setOpen(false)} title="Customize & Send Message">
        <div className="space-y-4">
          <div className="flex gap-2">
            <button type="button" className={`btn ${f.channel === "whatsapp" ? "grad text-white" : "btn-ghost"}`} onClick={() => switchCh("whatsapp")}><MessageCircle size={16} /> WhatsApp</button>
            <button type="button" className={`btn ${f.channel === "email" ? "grad text-white" : "btn-ghost"}`} onClick={() => switchCh("email")}><Mail size={16} /> Email</button>
          </div>
          <div><label className="label">Patient</label>
            <PatientSearchField
              value={f.patientId}
              patients={patients as SearchPatient[]}
              emptyLabel="— Custom recipient / clear patient —"
              placeholder="Search patient by name, phone or ID…"
              ariaLabel="Search patient for message"
              onChange={(pid, p) => {
                if (p) setPatients((prev) => (prev.some((x) => x.id === p.id) ? prev : [p as Patient, ...prev]));
                setF((s) => ({
                  ...s,
                  patientId: pid,
                  recipient: p ? (s.channel === "email" ? p.email ?? "" : p.phone ?? "") : "",
                }));
              }}
            />
          </div>
          <div><label className="label">{f.channel === "email" ? "Email" : "Mobile / WhatsApp"}</label><input className="input" value={f.recipient} onChange={(e) => setF({ ...f, recipient: e.target.value })} /></div>
          {f.channel === "email" && <div><label className="label">Subject</label><input className="input" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></div>}
          <div>
            <label className="label">Quick Customize Templates (English / हिन्दी)</label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {QUICK_TEMPLATES.map((t) => (
                <button key={t.label} type="button" className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200" onClick={() => fillTemplate(t)}>
                  {t.label}
                </button>
              ))}
            </div>
            <label className="label">Message</label>
            <textarea className="input" rows={6} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} placeholder="Write or customize your WhatsApp / Email message…" />
          </div>
          <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button><button type="button" className="btn-primary" disabled={busy || !f.recipient || !f.message} onClick={send}><Send size={16} /> Send</button></div>
        </div>
      </Modal>
    </div>
  );
}
