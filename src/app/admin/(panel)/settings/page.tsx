"use client";

import { useEffect, useState } from "react";
import { Save, Palette, Building2, Moon, Sun, ImageUp, Trash2, Stethoscope, MessageCircle, PlugZap, UserPlus, CalendarCheck, BellRing, Star, IdCard, MapPin, Wand2, ExternalLink, type LucideIcon } from "lucide-react";
import { api, useAdmin } from "@/components/admin/context";
import { PageHeader } from "@/components/admin/ui";
import { GradientPicker } from "@/components/ThemeSwitcher";
import { useTheme } from "@/components/ThemeProvider";
import type { ClinicInfo } from "@/lib/notify";
import { WhatsAppTemplateEditor } from "@/components/admin/WhatsAppTemplateEditor";
import type { TemplateKind } from "@/lib/message-templates";
import { clinicShortCode, mapEmbedUrl, mapLink, patientIdPrefix, sanitizeIdPrefix } from "@/lib/clinic-id";

const TABS: { id: string; label: string; icon: LucideIcon }[] = [
  { id: "clinic", label: "Clinic Profile", icon: Building2 },
  { id: "whatsapp", label: "WhatsApp Templates", icon: MessageCircle },
  { id: "branding", label: "Branding & Theme", icon: Palette },
  { id: "integrations", label: "Integrations", icon: PlugZap },
];

const WA_TEMPLATES: { kind: TemplateKind; label: string; title: string; hint: string; icon: LucideIcon }[] = [
  { kind: "patientRegistrationMessage", label: "🎉 Patient Registration", title: "🎉 Patient Registration Welcome Message", hint: "Sent to a new patient when they are registered on the Patients page. Includes their Patient ID, booking link and clinic hours.", icon: UserPlus },
  { kind: "patientAppointmentMessage", label: "💬 Patient Appointment", title: "💬 Patient Appointment Message", hint: "Sent to the patient when an appointment is booked, its status changes or it is rescheduled.", icon: CalendarCheck },
  { kind: "doctorAppointmentMessage", label: "🩺 Doctor Notification", title: "🩺 Doctor Appointment Notification", hint: "Sent to the doctor's WhatsApp for every new, updated or rescheduled appointment.", icon: BellRing },
  { kind: "feedbackMessage", label: "⭐ Post-visit Feedback", title: "⭐ Post-visit Feedback WhatsApp Message", hint: "Sent after a completed visit to request a review.", icon: Star },
];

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
  // The page shows "Loading…" until settings arrive, so reading the hash here cannot cause a hydration mismatch.
  const [tab, setTabState] = useState(() => {
    const fromHash = typeof window === "undefined" ? "" : window.location.hash.replace("#", "");
    return TABS.some((t) => t.id === fromHash) ? fromHash : "clinic";
  });
  const [waKind, setWaKind] = useState<TemplateKind>("patientRegistrationMessage");

  function setTab(id: string) {
    setTabState(id);
    window.history.replaceState(null, "", `#${id}`);
  }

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
      if (part === "clinic" && updated?.clinic) { setAdminClinic(updated.clinic); setClinic(updated.clinic); }
      toast(part === "clinic" ? "Clinic details saved — messages, website and campaigns updated" : "Default theme saved for website & panel");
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

  const activeTemplate = WA_TEMPLATES.find((t) => t.kind === waKind) ?? WA_TEMPLATES[0];
  const saveButton = (text: string) => editable && <button className="btn-primary mt-5" disabled={busy} onClick={() => save("clinic")}><Save size={16} /> {text}</button>;

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" subtitle="Clinic profile, WhatsApp message templates, branding and integrations." />

      <div role="tablist" aria-label="Settings sections" className="card flex gap-1 overflow-x-auto p-1.5">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${active ? "grad text-white shadow" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}
            >
              <Icon size={16} /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === "clinic" && (
        <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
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
              <div className="sm:col-span-2 rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
                <label className="label flex items-center gap-2"><IdCard size={16} className="text-[var(--p1)]" /> Patient ID Prefix</label>
                <div className="flex flex-wrap gap-2">
                  <input
                    className="input max-w-[220px] font-mono uppercase"
                    disabled={!editable}
                    placeholder={clinicShortCode(clinic.name)}
                    value={clinic.idPrefix ?? ""}
                    onChange={(e) => setClinic({ ...clinic, idPrefix: sanitizeIdPrefix(e.target.value) })}
                  />
                  {editable && (
                    <button type="button" className="btn-ghost" onClick={() => setClinic({ ...clinic, idPrefix: clinicShortCode(clinic.name) })}>
                      <Wand2 size={16} /> Generate from Clinic Name
                    </button>
                  )}
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  New patient IDs look like <span className="font-mono font-bold">{patientIdPrefix(clinic)}-2611-K9Q2</span>.
                  {" "}Leave empty to always use the short form of the clinic name ({clinicShortCode(clinic.name)}). Existing patient IDs are not changed.
                </p>
              </div>
              <div className="sm:col-span-2 rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
                <label className="label flex items-center gap-2"><MapPin size={16} className="text-[var(--p1)]" /> Google Maps Location Link</label>
                <input
                  className="input"
                  disabled={!editable}
                  placeholder="Paste a Google Maps share link, place URL or the embed code"
                  value={clinic.mapUrl ?? ""}
                  onChange={(e) => setClinic({ ...clinic, mapUrl: e.target.value })}
                />
                <p className="mt-2 text-xs text-slate-500">
                  In Google Maps, open your clinic → Share → copy the link (or &quot;Embed a map&quot; → copy HTML for an exact pin). Shown on the front website and available as {"{{map_link}}"} in messages. If empty, the map uses the clinic address.
                </p>
                {mapEmbedUrl(clinic) && (
                  <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                    <iframe title="Clinic location preview" src={mapEmbedUrl(clinic)} className="h-48 w-full" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
                  </div>
                )}
                {mapLink(clinic) && (
                  <a href={mapLink(clinic)} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--p1)] hover:underline">
                    <ExternalLink size={12} /> Test the directions link
                  </a>
                )}
              </div>
              <GoogleReviewsSettings clinic={clinic} editable={editable} onChange={(patch) => setClinic({ ...clinic, ...patch })} />
              {choice("websiteMode", "Client Product", [["website-panel", "Website + Backend Panel"], ["panel-only", "Only Backend Panel"], ["website-only", "Only Website"]])}
              {choice("websiteDesign", "Front Website Design", [["vibrant", "Vibrant Gradient"], ["serene", "Serene & Clinical"], ["editorial", "Editorial / Premium"]])}
            </div>
            <p className="mt-4 text-xs text-slate-500">Changing the clinic name, doctor name, address, phone or other contact details also updates them inside your custom WhatsApp templates, doctor bio, tagline and saved campaign messages.</p>
            {saveButton("Save Clinic Details")}
          </div>
          <div className="card h-fit p-6">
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
        </div>
      )}

      {tab === "whatsapp" && (
        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          <div className="space-y-4">
            <div className="card p-2">
              <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Message Templates</p>
              <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="WhatsApp templates">
                {WA_TEMPLATES.map((t) => {
                  const Icon = t.icon;
                  const active = waKind === t.kind;
                  return (
                    <button
                      key={t.kind}
                      type="button"
                      onClick={() => setWaKind(t.kind)}
                      className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold transition ${active ? "bg-[var(--p1)] text-white shadow" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}
                    >
                      <Icon size={16} /> {t.label}
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="card space-y-4 p-4">
              <h4 className="flex items-center gap-2 text-sm font-bold"><MessageCircle size={16} className="text-[var(--p1)]" /> WhatsApp Numbers</h4>
              {field("whatsapp", "Clinic WhatsApp (digits only)")}
              {field("doctorWhatsapp", "Doctor WhatsApp (with country code)")}
              {field("feedbackUrl", "Feedback / Google Review Link")}
              {editable && <button className="btn-primary w-full justify-center" disabled={busy} onClick={() => save("clinic")}><Save size={16} /> Save</button>}
            </div>
          </div>

          <div className="card p-6">
            <h3 className="mb-1 flex items-center gap-2 text-lg font-bold">{activeTemplate.title}</h3>
            <p className="mb-4 text-sm text-slate-500">
              {activeTemplate.hint} Pick a ready-made style, add emojis & icons, or tap a placeholder to insert it. A configured WhatsApp Cloud API sends automatically; otherwise WhatsApp opens with the message ready for you to press Send.
            </p>
            {waKind === "patientRegistrationMessage" && (
              <label className="mb-4 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-sm dark:border-emerald-900 dark:bg-emerald-950/40">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[var(--p1)]"
                  disabled={!editable}
                  checked={clinic.sendRegistrationMessage !== false}
                  onChange={(e) => setClinic({ ...clinic, sendRegistrationMessage: e.target.checked })}
                />
                <span><b>Send automatically on registration</b> — when a new patient with a mobile number is saved. You can always resend it with the 🎉 button on the Patients list.</span>
              </label>
            )}
            <WhatsAppTemplateEditor
              key={waKind}
              kind={waKind}
              label={activeTemplate.label}
              clinic={clinic}
              editable={editable}
              onChange={(v) => setClinic({ ...clinic, [waKind]: v })}
            />
            {saveButton("Save WhatsApp Templates")}
          </div>
        </div>
      )}

      {tab === "branding" && (
        <div className="grid gap-6 xl:grid-cols-2">
          <div className="space-y-6">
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
              <h3 className="mb-2 text-lg font-bold">Live Preview</h3>
              <div data-site-design={clinic.websiteDesign} className="site-hero grad overflow-hidden rounded-2xl p-6 text-white">
                <p className="text-xs font-bold uppercase tracking-widest text-white/80">{clinic.tagline}</p>
                <p className="mt-1 text-2xl font-black">{clinic.name}</p>
                <p className="text-sm text-white/90">{clinic.doctor}{clinic.doctorDegree ? ` · ${clinic.doctorDegree}` : ""}</p>
                <button className="btn-primary mt-4">Book Appointment</button>
              </div>
            </div>
          </div>
          <div className="card h-fit p-6">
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
        </div>
      )}

      {tab === "integrations" && (
        <div className="card max-w-3xl p-6 text-sm">
          <h3 className="mb-2 flex items-center gap-2 text-lg font-bold"><PlugZap className="text-[var(--p1)]" /> Integrations (environment variables)</h3>
          <ul className="list-disc space-y-1 pl-5 text-slate-600 dark:text-slate-300">
            <li><b>Email:</b> SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM</li>
            <li><b>WhatsApp Cloud API:</b> WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID (otherwise manual wa.me send)</li>
            <li><b>Security:</b> SESSION_SECRET</li>
          </ul>
        </div>
      )}
    </div>
  );
}

type ReviewsStatus = { configured: boolean; data: { name: string; rating: number | null; total: number; reviews: unknown[]; mapsUrl: string } | null; error?: string };

function GoogleReviewsSettings({ clinic, editable, onChange }: { clinic: ClinicInfo; editable: boolean; onChange: (patch: Partial<ClinicInfo>) => void }) {
  const [status, setStatus] = useState<ReviewsStatus | null>(null);
  const [checking, setChecking] = useState(false);
  async function refresh() {
    setChecking(true);
    try {
      setStatus(await api<ReviewsStatus>("/api/google-reviews?refresh=1"));
    } catch {
      setStatus({ configured: false, data: null, error: "Could not check Google reviews" });
    } finally {
      setChecking(false);
    }
  }
  useEffect(() => {
    let alive = true;
    api<ReviewsStatus>("/api/google-reviews")
      .then((s) => alive && setStatus(s))
      .catch(() => alive && setStatus({ configured: false, data: null, error: "Could not check Google reviews" }));
    return () => {
      alive = false;
    };
  }, []);
  return (
    <div className="sm:col-span-2 rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
      <label className="label flex items-center gap-2"><Star size={16} className="text-amber-400" /> Google Reviews on Website</label>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Google Review Link (&quot;Write a review&quot; button)</label>
          <input className="input" disabled={!editable} placeholder="https://g.page/r/…/review" value={clinic.feedbackUrl ?? ""} onChange={(e) => onChange({ feedbackUrl: e.target.value })} />
        </div>
        <div>
          <label className="label">Google Place ID (optional)</label>
          <input className="input font-mono" disabled={!editable} placeholder="ChIJ…" value={clinic.googlePlaceId ?? ""} onChange={(e) => onChange({ googlePlaceId: e.target.value })} />
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Real Google rating and the latest reviews are loaded live from Google and refreshed every 6 hours. If reviews show a different business, paste your clinic&apos;s Place ID (find it with Google&apos;s{" "}
        <a className="font-semibold text-[var(--p1)] hover:underline" href="https://developers.google.com/maps/documentation/places/web-service/place-id#find-id" target="_blank" rel="noreferrer">Place ID Finder</a>) and save.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        {!status ? (
          <span className="text-slate-400">Checking Google connection…</span>
        ) : status.data ? (
          <span className="rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
            ✓ Connected: {status.data.name} · {status.data.rating ?? "–"}★ from {status.data.total} reviews
          </span>
        ) : (
          <span className="rounded-full bg-amber-50 px-3 py-1 font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
            {status.configured ? status.error || "No Google reviews found" : "Google Places API key not configured yet"}
          </span>
        )}
        <button type="button" className="btn-ghost !py-1 text-xs" disabled={checking} onClick={refresh}>{checking ? "Refreshing…" : "Refresh now"}</button>
        {status?.data?.mapsUrl && <a href={status.data.mapsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-[var(--p1)] hover:underline"><ExternalLink size={12} /> Open on Google</a>}
      </div>
      <p className="mt-2 text-xs text-slate-400">Save clinic details before pressing Refresh after changing the Place ID.</p>
    </div>
  );
}
