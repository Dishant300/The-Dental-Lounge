"use client";

import { useEffect, useState } from "react";
import { Save, Palette, Building2, Moon, Sun, ImageUp, Trash2, Stethoscope, MessageCircle } from "lucide-react";
import { api, useAdmin } from "@/components/admin/context";
import { PageHeader } from "@/components/admin/ui";
import { GradientPicker } from "@/components/ThemeSwitcher";
import { useTheme } from "@/components/ThemeProvider";
import type { ClinicInfo } from "@/lib/notify";
import { WhatsAppTemplateEditor } from "@/components/admin/WhatsAppTemplateEditor";

export default function SettingsPage() {
  const { toast, can, setClinic: setAdminClinic } = useAdmin();
  const { gradient, mode, setMode } = useTheme();
  const [clinic, setClinic] = useState<ClinicInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [hasLogo, setHasLogo] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoBust, setLogoBust] = useState(0);
  const [hasDoctorPhoto, setHasDoctorPhoto] = useState(false);
  const [doctorPhotoPreview, setDoctorPhotoPreview] = useState<string | null>(null);
  const [doctorPhotoBust, setDoctorPhotoBust] = useState(0);

  function pickLogo(file: File | undefined) {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return toast("Please choose a PNG, JPG or WebP image", "err");
    const img = new window.Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, 512 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      let data = c.toDataURL("image/png");
      if (data.length > 800_000) data = c.toDataURL("image/jpeg", 0.85);
      setLogoPreview(data);
      URL.revokeObjectURL(url);
    };
    img.onerror = () => { toast("Could not read that image", "err"); URL.revokeObjectURL(url); };
    img.src = url;
  }
  function pickDoctorPhoto(file: File | undefined) {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) return toast("Please choose a PNG, JPG or WebP image", "err");
    const img = new window.Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, 640 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      let data = c.toDataURL("image/jpeg", 0.86);
      if (data.length > 800_000) data = c.toDataURL("image/jpeg", 0.72);
      setDoctorPhotoPreview(data);
      URL.revokeObjectURL(url);
    };
    img.onerror = () => { toast("Could not read that image", "err"); URL.revokeObjectURL(url); };
    img.src = url;
  }
  async function saveDoctorPhoto(value: string | null) {
    setBusy(true);
    try {
      await api("/api/settings", { method: "PUT", json: { doctorPhoto: value } });
      setHasDoctorPhoto(value !== null);
      setDoctorPhotoPreview(null);
      setDoctorPhotoBust(Date.now());
      toast(value ? "Doctor photo saved and published on the front website" : "Doctor photo removed; the default portrait is restored");
    } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  }
  async function saveLogo(value: string | null) {
    setBusy(true);
    try {
      await api("/api/settings", { method: "PUT", json: { logo: value } });
      setHasLogo(value !== null);
      setLogoPreview(null);
      const v = Date.now();
      setLogoBust(v);
      // refresh the logo already shown elsewhere on this screen (sidebar)
      document.querySelectorAll("img").forEach((i) => { if (i.src.includes("/api/logo")) i.src = `/api/logo?v=${v}`; });
      toast(value ? "Logo saved — it now appears on the website, panel, invoices and messages" : "Logo removed — default logo restored");
    } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  }

  useEffect(() => {
    api<{ clinic: ClinicInfo; hasLogo: boolean; hasDoctorPhoto: boolean }>("/api/settings")
      .then((d) => { setClinic(d.clinic); setHasLogo(d.hasLogo); setHasDoctorPhoto(d.hasDoctorPhoto); })
      .catch((e) => toast(e.message, "err"));
  }, [toast]);

  async function save(part: "clinic" | "theme") {
    setBusy(true);
    try {
      const updated = await api<{ clinic?: ClinicInfo }>("/api/settings", { method: "PUT", json: part === "clinic" ? { clinic } : { theme: { gradient, mode } } });
      if (part === "clinic" && updated?.clinic) setAdminClinic(updated.clinic);
      toast(part === "clinic" ? "Clinic details saved" : "Default theme saved for website & panel");
    } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  }

  if (!clinic) return <div className="text-slate-400">Loading…</div>;
  const editable = can("settings", "edit");
  const field = (k: keyof ClinicInfo, label: string, span?: boolean, multiline = false) => (
    <div key={k} className={span ? "sm:col-span-2" : ""}>
      <label className="label">{label}</label>
      {multiline ? (
        <textarea className="input" rows={3} disabled={!editable} value={String(clinic[k] ?? "")} onChange={(e) => setClinic({ ...clinic, [k]: e.target.value })} />
      ) : (
        <input className="input" disabled={!editable} value={String(clinic[k] ?? "")} onChange={(e) => setClinic({ ...clinic, [k]: e.target.value })} />
      )}
    </div>
  );
  const choice = (k: keyof ClinicInfo, label: string, options: [string, string][]) => (
    <div key={k}>
      <label className="label">{label}</label>
      <select className="input" disabled={!editable} value={String(clinic[k] ?? "")} onChange={(e) => setClinic({ ...clinic, [k]: e.target.value } as ClinicInfo)}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" subtitle="Clinic branding, contact details and the default gradient theme." />
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="card p-6">
          <h3 className="mb-4 flex items-center gap-2 text-lg font-bold"><Building2 className="text-[var(--p1)]" /> Clinic Profile</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {field("name", "Clinic Name")}
            {field("doctor", "Doctor Name")}
            {field("doctorDegree", "Doctor Degrees / Qualifications")}
            {field("doctorTitle", "Doctor Title / Designation")}
            {field("doctorBio", "Doctor Biography", true, true)}
            {field("doctorSpecialties", "Doctor Specialties (one per line)", true, true)}
            {field("tagline", "Tagline", true)}
            {field("phone", "Phone")}
            {field("whatsapp", "WhatsApp Number (with country code, digits only)")}
            {field("email", "Email")}
            {field("gstin", "GSTIN (optional)")}
            {field("address", "Address", true)}
            {field("hours", "Working Hours", true)}
            {choice("websiteMode", "Client Product", [["website-panel", "Website + Backend Panel"], ["panel-only", "Only Backend Panel"]])}
            {choice("websiteDesign", "Front Website Design", [["vibrant", "Vibrant Gradient"], ["serene", "Serene & Clinical"], ["editorial", "Editorial / Premium"]])}
          </div>
          {editable && <button className="btn-primary mt-5" disabled={busy} onClick={() => save("clinic")}><Save size={16} /> Save Clinic Details</button>}
        </div>
        <div className="space-y-6">
          <div className="card p-6">
            <h3 className="mb-1 flex items-center gap-2 text-lg font-bold"><MessageCircle className="text-[var(--p1)]" /> WhatsApp Templates & Feedback</h3>
            <p className="mb-4 text-sm text-slate-500">Appointment booking and status changes can open a message for both patient and doctor. A configured WhatsApp Cloud API sends automatically; otherwise WhatsApp opens with the message ready for you to press Send. Pick a ready-made style, add emojis, or tap a placeholder to insert it — smart placeholders like greeting, status_headline and day_hint adapt automatically to each appointment.</p>
            <div className="grid gap-4">
              {field("doctorWhatsapp", "Doctor WhatsApp (with country code)")}
              <WhatsAppTemplateEditor kind="patientAppointmentMessage" label="💬 Patient Appointment Message" clinic={clinic} editable={editable} onChange={(v) => setClinic({ ...clinic, patientAppointmentMessage: v })} />
              <WhatsAppTemplateEditor kind="doctorAppointmentMessage" label="🩺 Doctor Appointment Notification" clinic={clinic} editable={editable} onChange={(v) => setClinic({ ...clinic, doctorAppointmentMessage: v })} />
              {field("feedbackUrl", "Post-visit Feedback / Review Link", true)}
              <WhatsAppTemplateEditor kind="feedbackMessage" label="⭐ Post-visit Feedback WhatsApp Message" clinic={clinic} editable={editable} onChange={(v) => setClinic({ ...clinic, feedbackMessage: v })} />
            </div>
            {editable && <button className="btn-primary mt-4" disabled={busy} onClick={() => save("clinic")}><Save size={16} /> Save WhatsApp Settings</button>}
          </div>
          <div className="card p-6">
            <h3 className="mb-1 flex items-center gap-2 text-lg font-bold"><Stethoscope className="text-[var(--p1)]" /> Doctor Photo</h3>
            <p className="mb-4 text-sm text-slate-500">Upload the lead dentist&apos;s portrait (PNG, JPG or WebP). It appears beside the dentist biography on the front website. If no photo is set, the bundled sample portrait is used.</p>
            <div className="flex flex-wrap items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={doctorPhotoPreview ?? `/api/doctor-photo?v=${doctorPhotoBust}`} alt="Doctor portrait preview" className="h-32 w-24 rounded-2xl border border-slate-200 bg-white object-cover dark:border-slate-700" />
              <div className="space-y-2">
                {editable && <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Upload doctor photo" className="input text-xs" onChange={(e) => pickDoctorPhoto(e.target.files?.[0])} />}
                <div className="flex flex-wrap gap-2">
                  {editable && doctorPhotoPreview && <button className="btn-primary" disabled={busy} onClick={() => saveDoctorPhoto(doctorPhotoPreview)}><Save size={16} /> Save Doctor Photo</button>}
                  {editable && hasDoctorPhoto && !doctorPhotoPreview && <button className="btn-ghost" disabled={busy} onClick={() => saveDoctorPhoto(null)}><Trash2 size={16} /> Remove Photo</button>}
                </div>
                <p className="text-xs text-slate-400">{doctorPhotoPreview ? "Preview — save to publish this portrait." : hasDoctorPhoto ? "Custom doctor photo in use." : "Default portrait in use."}</p>
              </div>
            </div>
          </div>
          <div className="card p-6">
            <h3 className="mb-1 flex items-center gap-2 text-lg font-bold"><ImageUp className="text-[var(--p1)]" /> Clinic Logo</h3>
            <p className="mb-4 text-sm text-slate-500">Upload this clinic&apos;s own logo (PNG, JPG or WebP). It replaces the logo on the website, admin panel, login screen, invoices, estimates and payslips.</p>
            <div className="flex flex-wrap items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logoPreview ?? `/api/logo?v=${logoBust}`} alt="Clinic logo" className="h-24 w-24 rounded-2xl border border-slate-200 bg-white object-contain p-1 dark:border-slate-700" />
              <div className="space-y-2">
                {editable && <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Upload clinic logo" className="input text-xs" onChange={(e) => pickLogo(e.target.files?.[0])} />}
                <div className="flex flex-wrap gap-2">
                  {editable && logoPreview && <button className="btn-primary" disabled={busy} onClick={() => saveLogo(logoPreview)}><Save size={16} /> Save Logo</button>}
                  {editable && hasLogo && !logoPreview && <button className="btn-ghost" disabled={busy} onClick={() => saveLogo(null)}><Trash2 size={16} /> Remove (use default)</button>}
                </div>
                <p className="text-xs text-slate-400">{logoPreview ? "Preview — press Save Logo to apply." : hasLogo ? "Custom logo in use." : "Default logo in use."}</p>
              </div>
            </div>
          </div>
          <div className="card p-6">
            <h3 className="mb-1 flex items-center gap-2 text-lg font-bold"><Palette className="text-[var(--p1)]" /> Gradient Theme</h3>
            <p className="mb-4 text-sm text-slate-500">Pick a gradient — it applies instantly to the admin panel and public website. Save to make it the default for all visitors.</p>
            <GradientPicker />
            <div className="mt-5 flex items-center gap-3">
              <span className="text-sm font-semibold">Default Mode:</span>
              <button className={`btn ${mode === "light" ? "grad text-white" : "btn-ghost"}`} onClick={() => setMode("light")}><Sun size={16} /> Light</button>
              <button className={`btn ${mode === "dark" ? "grad text-white" : "btn-ghost"}`} onClick={() => setMode("dark")}><Moon size={16} /> Dark</button>
            </div>
            {editable && <button className="btn-primary mt-5" disabled={busy} onClick={() => save("theme")}><Save size={16} /> Save as Site Default</button>}
          </div>
          <div className="card p-6">
            <h3 className="mb-2 text-lg font-bold">Live Preview</h3>
            <div data-site-design={clinic.websiteDesign} className="site-hero grad overflow-hidden rounded-2xl p-6 text-white">
              <p className="text-xs font-bold uppercase tracking-widest text-white/80">{clinic.tagline}</p>
              <p className="mt-1 text-2xl font-black">{clinic.name}</p>
              <p className="text-sm text-white/90">{clinic.doctor}{clinic.doctorDegree ? ` · ${clinic.doctorDegree}` : ""}</p>
              <button className="btn-primary mt-4">Book Appointment</button>
            </div>
          </div>
          <div className="card p-6 text-sm">
            <h3 className="mb-2 text-lg font-bold">Integrations (environment variables)</h3>
            <ul className="list-disc space-y-1 pl-5 text-slate-600 dark:text-slate-300">
              <li><b>Email:</b> SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM</li>
              <li><b>WhatsApp Cloud API:</b> WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID (otherwise manual wa.me send)</li>
              <li><b>Security:</b> SESSION_SECRET</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
