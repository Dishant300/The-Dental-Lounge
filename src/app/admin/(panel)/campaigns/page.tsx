"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BookmarkCheck, Check, CheckCircle2, Copy, ExternalLink, ImagePlus, Languages, ListChecks, Megaphone, MessageCircle,
  Radio, Save, Search, Send, Sparkles, Trash2, Users, User, X,
} from "lucide-react";
import { api, useAdmin } from "@/components/admin/context";
import { Modal, PageHeader } from "@/components/admin/ui";
import { PatientSearchField, type SearchPatient } from "@/components/admin/PatientSearchField";
import { PosterCanvas, type PosterConfig, type PosterLayout } from "@/components/admin/PosterCanvas";
import {
  AI_BACKDROPS,
  FESTIVAL_PRESETS,
  defaultCampaignWhatsappMessage,
  renderCampaignMessage,
  type CampaignLanguage,
  type FestivalMotif,
  type FestivalPreset,
} from "@/lib/festivals";

type Patient = {
  id: number;
  patientCode?: string | null;
  firstName: string;
  lastName?: string | null;
  phone?: string | null;
  city?: string | null;
};

type SavedCampaign = {
  id: number;
  name: string;
  festivalKey: string;
  language: CampaignLanguage;
  aspect: "square" | "portrait";
  titleEn: string;
  titleHi: string | null;
  subtitleEn: string | null;
  subtitleHi: string | null;
  messageEn: string | null;
  messageHi: string | null;
  offerBadge: string | null;
  gradientFrom: string | null;
  gradientTo: string | null;
  accentColor: string | null;
  motif: FestivalMotif | null;
  whatsappMessage: string;
  posterDataUrl: string | null;
  createdAt: string;
};

type SendResultItem = {
  patientId: number | null;
  patientName: string;
  phone: string;
  message: string;
  status: string;
  link?: string | null;
  error?: string | null;
  opened?: boolean;
};

const MOTIFS: [FestivalMotif, string][] = [
  ["diyas", "Diwali Diyas"],
  ["colors", "Holi Colours"],
  ["marigold", "Marigold Toran"],
  ["tricolor", "Indian Tricolor"],
  ["crescent", "Crescent & Stars"],
  ["lotus", "Lotus / Festive"],
  ["kite", "Kites / Sankranti"],
  ["rakhi", "Rakhi"],
  ["snowflakes", "Snowflakes"],
  ["dental", "Dental Care"],
  ["sparkles", "Sparkles"],
];

const PLACEHOLDERS = [
  ["{{patient_name}}", "+ Patient Name"],
  ["{{offer}}", "+ Offer"],
  ["{{clinic_name}}", "+ Clinic"],
  ["{{doctor}}", "+ Doctor"],
  ["{{doctor_degree}}", "+ Degree"],
  ["{{clinic_phone}}", "+ Phone"],
  ["{{clinic_address}}", "+ Address"],
  ["{{map_link}}", "+ Map Link"],
  ["{{booking_link}}", "+ Booking Link"],
] as const;

export default function CampaignsPage() {
  const { clinic, toast, can } = useAdmin();
  const initialPreset = FESTIVAL_PRESETS[0];
  const [festSearch, setFestSearch] = useState("");
  const [festCat, setFestCat] = useState<string>("All");
  const [campaignName, setCampaignName] = useState(`${initialPreset.name} Campaign`);
  const [config, setConfig] = useState<PosterConfig>({
    festivalKey: initialPreset.key,
    language: "bilingual",
    aspect: "square",
    layout: "royal",
    motif: initialPreset.motif,
    aiBackdrop: initialPreset.aiBackdrop,
    backdropStrength: 0.56,
    from: initialPreset.from,
    to: initialPreset.to,
    accent: initialPreset.accent,
    titleEn: initialPreset.titleEn,
    titleHi: initialPreset.titleHi,
    subtitleEn: initialPreset.subtitleEn,
    subtitleHi: initialPreset.subtitleHi,
    messageEn: initialPreset.messageEn,
    messageHi: initialPreset.messageHi,
    offerBadge: initialPreset.offerDefault,
    customBgUrl: null,
  });
  const [whatsappTemplate, setWhatsappTemplate] = useState(() => defaultCampaignWhatsappMessage(initialPreset, "bilingual"));
  const [savedCampaigns, setSavedCampaigns] = useState<SavedCampaign[]>([]);
  const [activeCampaignId, setActiveCampaignId] = useState<number | null>(null);
  const latestPosterRef = useRef<string>("");

  // Audience & Send state
  const [patients, setPatients] = useState<Patient[]>([]);
  const [targetMode, setTargetMode] = useState<"single" | "multiple" | "all" | "broadcast">("single");
  const [broadcastAudience, setBroadcastAudience] = useState<"all" | "selected">("all");
  const [broadcastName, setBroadcastName] = useState("Valued Patient");
  const [broadcastInfo, setBroadcastInfo] = useState<{ message: string; shareLink: string; phones: string[]; cloudApi: boolean; sentCount: number; total: number } | null>(null);
  const [singlePatientId, setSinglePatientId] = useState("");
  const [customPhone, setCustomPhone] = useState("");
  const [customName, setCustomName] = useState("");
  const [patientFilter, setPatientFilter] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [sending, setSending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [broadcastResults, setBroadcastResults] = useState<SendResultItem[] | null>(null);
  const msgRef = useRef<HTMLTextAreaElement>(null);

  const loadSaved = useCallback(() => {
    api<{ data: SavedCampaign[] }>("/api/campaigns?limit=100").then((d) => setSavedCampaigns(d.data)).catch(() => {});
  }, []);

  useEffect(() => {
    loadSaved();
    api<{ data: Patient[] }>("/api/patients?limit=2000&sort=firstName&dir=asc")
      .then((d) => {
        setPatients(d.data);
        const withPhones = d.data.filter((p) => p.phone?.trim());
        if (withPhones[0]) setSinglePatientId(String(withPhones[0].id));
      })
      .catch(() => {});
  }, [loadSaved]);

  const filteredPresets = useMemo(() => {
    const q = festSearch.trim().toLowerCase();
    return FESTIVAL_PRESETS.filter(
      (f) =>
        (festCat === "All" || f.category === festCat) &&
        (!q || `${f.name} ${f.nameHi} ${f.titleEn} ${f.titleHi}`.toLowerCase().includes(q)),
    );
  }, [festSearch, festCat]);

  const patientsWithPhone = useMemo(() => {
    const q = patientFilter.trim().toLowerCase();
    return patients.filter(
      (p) =>
        Boolean(p.phone?.trim()) &&
        (!q || `${p.firstName} ${p.lastName ?? ""} ${p.phone ?? ""} ${p.city ?? ""} ${p.patientCode ?? ""}`.toLowerCase().includes(q)),
    );
  }, [patients, patientFilter]);

  const allWithPhone = useMemo(() => patients.filter((p) => Boolean(p.phone?.trim())), [patients]);
  const selectedPatients = useMemo(
    () => selectedIds.map((id) => patients.find((p) => p.id === id)).filter((p): p is Patient => Boolean(p)),
    [selectedIds, patients],
  );

  function applyPreset(preset: FestivalPreset) {
    setActiveCampaignId(null);
    setCampaignName(`${preset.name} Campaign`);
    setConfig((c) => ({
      ...c,
      festivalKey: preset.key,
      motif: preset.motif,
      aiBackdrop: preset.aiBackdrop,
      customBgUrl: null,
      from: preset.from,
      to: preset.to,
      accent: preset.accent,
      titleEn: preset.titleEn,
      titleHi: preset.titleHi,
      subtitleEn: preset.subtitleEn,
      subtitleHi: preset.subtitleHi,
      messageEn: preset.messageEn,
      messageHi: preset.messageHi,
      offerBadge: preset.offerDefault,
    }));
    setWhatsappTemplate(defaultCampaignWhatsappMessage(preset, config.language));
  }

  function changeLanguage(lang: CampaignLanguage) {
    setConfig((c) => ({ ...c, language: lang }));
    const matched = FESTIVAL_PRESETS.find((f) => f.key === config.festivalKey);
    if (matched) setWhatsappTemplate(defaultCampaignWhatsappMessage(matched, lang));
  }

  function loadSavedCampaign(c: SavedCampaign) {
    const matched = FESTIVAL_PRESETS.find((f) => f.key === c.festivalKey);
    setActiveCampaignId(c.id);
    setCampaignName(c.name);
    setConfig({
      festivalKey: c.festivalKey,
      language: c.language,
      aspect: c.aspect || "square",
      layout: "royal",
      motif: (c.motif as FestivalMotif) || "sparkles",
      aiBackdrop: matched?.aiBackdrop ?? "/posters/dental-care.jpg",
      backdropStrength: 0.56,
      from: c.gradientFrom || "#0fb5b1",
      to: c.gradientTo || "#154f9c",
      accent: c.accentColor || "#d4a017",
      titleEn: c.titleEn,
      titleHi: c.titleHi ?? "",
      subtitleEn: c.subtitleEn ?? "",
      subtitleHi: c.subtitleHi ?? "",
      messageEn: c.messageEn ?? "",
      messageHi: c.messageHi ?? "",
      offerBadge: c.offerBadge ?? "",
      customBgUrl: null,
    });
    setWhatsappTemplate(c.whatsappMessage);
    toast(`Loaded "${c.name}"`);
  }

  function insertPlaceholder(token: string) {
    const el = msgRef.current;
    if (!el) {
      setWhatsappTemplate((t) => `${t} ${token}`);
      return;
    }
    const start = el.selectionStart ?? whatsappTemplate.length;
    const end = el.selectionEnd ?? whatsappTemplate.length;
    const next = whatsappTemplate.slice(0, start) + token + whatsappTemplate.slice(end);
    setWhatsappTemplate(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  }

  function uploadBgImage(file: File | undefined) {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      return toast("Choose a PNG, JPG or WebP image", "err");
    }
    const url = URL.createObjectURL(file);
    setConfig((c) => ({ ...c, customBgUrl: url }));
  }

  async function saveCampaign() {
    setSaving(true);
    try {
      const payload = {
        name: campaignName.trim() || config.titleEn,
        festivalKey: config.festivalKey,
        language: config.language,
        aspect: config.aspect,
        titleEn: config.titleEn,
        titleHi: config.titleHi,
        subtitleEn: config.subtitleEn,
        subtitleHi: config.subtitleHi,
        messageEn: config.messageEn,
        messageHi: config.messageHi,
        offerBadge: config.offerBadge,
        gradientFrom: config.from,
        gradientTo: config.to,
        accentColor: config.accent,
        motif: config.motif,
        whatsappMessage: whatsappTemplate,
        posterDataUrl: latestPosterRef.current || null,
        createdBy: clinic.doctor,
      };
      const saved = activeCampaignId
        ? await api<SavedCampaign>(`/api/campaigns/${activeCampaignId}`, { method: "PUT", json: payload })
        : await api<SavedCampaign>("/api/campaigns", { method: "POST", json: payload });
      setActiveCampaignId(saved.id);
      toast("Campaign & poster saved");
      loadSaved();
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setSaving(false);
    }
  }

  async function deleteCampaign(id: number) {
    if (!confirm("Delete this saved campaign?")) return;
    try {
      await api(`/api/campaigns/${id}`, { method: "DELETE" });
      if (activeCampaignId === id) setActiveCampaignId(null);
      toast("Campaign deleted");
      loadSaved();
    } catch (e) {
      toast((e as Error).message, "err");
    }
  }

  const singlePatient = patients.find((p) => String(p.id) === singlePatientId);
  const previewName =
    targetMode === "single"
      ? singlePatient
        ? `${singlePatient.firstName} ${singlePatient.lastName ?? ""}`.trim()
        : customName || "Aarav Sharma"
      : targetMode === "broadcast"
        ? broadcastName || "Valued Patient"
        : selectedPatients[0]
          ? `${selectedPatients[0].firstName} ${selectedPatients[0].lastName ?? ""}`.trim()
          : "Aarav Sharma";

  const previewText = useMemo(
    () =>
      renderCampaignMessage(whatsappTemplate, clinic, {
        patientName: previewName,
        offer: config.offerBadge,
        bookingLink: typeof window !== "undefined" ? `${window.location.origin}/book` : clinic.phone,
      }),
    [whatsappTemplate, clinic, previewName, config.offerBadge],
  );

  async function sendCampaign() {
    if (!whatsappTemplate.trim()) return toast("Please enter a WhatsApp message", "err");
    if (targetMode === "single") {
      if (!singlePatientId && !customPhone.trim()) return toast("Select a patient or enter a WhatsApp number", "err");
      const previewWin = window.open("about:blank", "_blank");
      setSending(true);
      try {
        const res = await api<{ cloudApi: boolean; results: SendResultItem[] }>("/api/campaigns/send", {
          method: "POST",
          json: {
            mode: "single",
            patientId: singlePatientId ? Number(singlePatientId) : undefined,
            phone: !singlePatientId ? customPhone.trim() : undefined,
            patientName: !singlePatientId ? customName.trim() : undefined,
            messageTemplate: whatsappTemplate,
            offer: config.offerBadge,
            campaignId: activeCampaignId ?? undefined,
            campaignName,
          },
        });
        const item = res.results[0];
        if (item?.status === "sent") {
          try { previewWin?.close(); } catch {}
          toast(`Campaign WhatsApp sent automatically to ${item.patientName}`);
        } else if (item?.link) {
          if (previewWin && !previewWin.closed) previewWin.location.href = item.link;
          else window.open(item.link, "_blank");
          toast("WhatsApp opened — paste the copied poster image (Ctrl+V) and press Send!");
        } else {
          try { previewWin?.close(); } catch {}
          toast(item?.error || "Could not send", "err");
        }
      } catch (e) {
        try { previewWin?.close(); } catch {}
        toast((e as Error).message, "err");
      } finally {
        setSending(false);
      }
      return;
    }

    if (targetMode === "broadcast") {
      if (broadcastAudience === "selected" && !selectedIds.length) return toast("Select at least one patient for the broadcast", "err");
      if (broadcastAudience === "all" && !allWithPhone.length) return toast("No patients with WhatsApp numbers found", "err");
      setSending(true);
      try {
        const res = await api<{ cloudApi: boolean; total: number; sentCount: number; message: string; shareLink: string; phones: string[] }>("/api/campaigns/send", {
          method: "POST",
          json: {
            mode: "broadcast",
            audience: broadcastAudience,
            patientIds: broadcastAudience === "selected" ? selectedIds : undefined,
            broadcastName,
            messageTemplate: whatsappTemplate,
            offer: config.offerBadge,
            campaignId: activeCampaignId ?? undefined,
            campaignName,
          },
        });
        setBroadcastInfo({ message: res.message, shareLink: res.shareLink, phones: res.phones, cloudApi: res.cloudApi, sentCount: res.sentCount, total: res.total });
        toast(res.cloudApi ? `Broadcast sent to ${res.sentCount} of ${res.total} patient(s)` : `Broadcast ready for ${res.total} patient(s)`);
      } catch (e) {
        toast((e as Error).message, "err");
      } finally {
        setSending(false);
      }
      return;
    }

    const sendAll = targetMode === "all";
    if (sendAll && !allWithPhone.length) return toast("No patients with WhatsApp numbers found", "err");
    if (!sendAll && !selectedIds.length) return toast("Select at least one patient to send", "err");
    setSending(true);
    try {
      const res = await api<{ cloudApi: boolean; total: number; sentCount: number; results: SendResultItem[] }>("/api/campaigns/send", {
        method: "POST",
        json: {
          mode: sendAll ? "all" : "selected",
          patientIds: sendAll ? undefined : selectedIds,
          messageTemplate: whatsappTemplate,
          offer: config.offerBadge,
          campaignId: activeCampaignId ?? undefined,
          campaignName,
        },
      });
      if (res.cloudApi && res.sentCount === res.total) {
        toast(`Sent campaign automatically to all ${res.sentCount} patient(s)!`);
      } else {
        setBroadcastResults(res.results);
        toast(`Prepared campaign for ${res.total} patient(s)`);
      }
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setSending(false);
    }
  }

  const toggleAllFiltered = () => {
    const ids = patientsWithPhone.map((p) => p.id);
    const allSelected = ids.length > 0 && ids.every((id) => selectedIds.includes(id));
    if (allSelected) setSelectedIds((s) => s.filter((id) => !ids.includes(id)));
    else setSelectedIds((s) => Array.from(new Set([...s, ...ids])));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Festival & Custom Campaigns"
        subtitle="Design bilingual Hindi & English posters with your clinic logo, customize your WhatsApp message, and send to one, multiple, all patients or as a broadcast."
      >
        <Link href="/admin/notifications" className="btn-ghost"><MessageCircle size={16} /> View Sent Log</Link>
        {can("notifications", "create") && (
          <button type="button" className="btn-primary" disabled={saving} onClick={saveCampaign}>
            <Save size={16} /> {saving ? "Saving…" : activeCampaignId ? "Update Saved Campaign" : "Save Campaign"}
          </button>
        )}
      </PageHeader>

      {/* FESTIVAL / CUSTOM SELECTOR */}
      <div className="card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {["All", "Indian Festival", "National Day", "Dental Campaign"].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFestCat(cat)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${festCat === cat ? "grad text-white shadow" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"}`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-auto sm:min-w-[210px]">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input !py-1.5 !pl-9 text-xs" placeholder="Search festival (Diwali, Holi, Eid…)" value={festSearch} onChange={(e) => setFestSearch(e.target.value)} />
          </div>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {filteredPresets.map((f) => {
            const active = config.festivalKey === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => applyPreset(f)}
                className={`shrink-0 rounded-2xl border px-3.5 py-2 text-left transition ${active ? "border-transparent text-white shadow-md" : "border-slate-200 bg-white hover:border-[var(--p1)] dark:border-slate-700 dark:bg-slate-800/70"}`}
                style={active ? { backgroundImage: `linear-gradient(135deg, ${f.from}, ${f.to})` } : undefined}
              >
                <p className="text-xs font-extrabold">{f.name}</p>
                <p className={`text-[11px] ${active ? "text-white/85" : "text-slate-500 dark:text-slate-400"}`}>{f.nameHi}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* STUDIO: POSTER PREVIEW + TEXT EDITOR */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="card space-y-4 p-4 sm:p-5 xl:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-bold"><Sparkles size={17} className="text-[var(--p1)]" /> Artwork &amp; Poster Preview</h2>
            <div className="flex gap-1 rounded-xl bg-slate-100 p-0.5 dark:bg-slate-800">
              <button type="button" onClick={() => setConfig((c) => ({ ...c, aspect: "square" }))} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${config.aspect === "square" ? "grad text-white" : "text-slate-500"}`}>1:1 Post</button>
              <button type="button" onClick={() => setConfig((c) => ({ ...c, aspect: "portrait" }))} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${config.aspect === "portrait" ? "grad text-white" : "text-slate-500"}`}>4:5 Status</button>
            </div>
          </div>
          <PosterCanvas
            config={config}
            clinic={clinic}
            onDataUrl={(url) => { latestPosterRef.current = url; }}
          />
        </div>

        <div className="space-y-6 xl:col-span-7">
          <div className="card space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-bold"><Languages size={17} className="text-[var(--p1)]" /> Poster Artwork Content (English &amp; हिन्दी)</h2>
              <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-0.5 dark:bg-slate-800">
                {([
                  ["bilingual", "English + हिन्दी"],
                  ["hi", "केवल हिन्दी"],
                  ["en", "English Only"],
                ] as const).map(([val, label]) => (
                  <button key={val} type="button" onClick={() => changeLanguage(val)} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${config.language === val ? "grad text-white" : "text-slate-500"}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label">Campaign Name</label><input className="input" value={campaignName} onChange={(e) => setCampaignName(e.target.value)} /></div>
              <div><label className="label">Offer / Camp Badge</label><input className="input" value={config.offerBadge} onChange={(e) => setConfig({ ...config, offerBadge: e.target.value })} placeholder="e.g. Free Dental Checkup / निःशुल्क जांच" /></div>
              <div><label className="label">Title (English)</label><input className="input" value={config.titleEn} onChange={(e) => setConfig({ ...config, titleEn: e.target.value })} /></div>
              <div><label className="label">Title (हिन्दी)</label><input className="input" value={config.titleHi} onChange={(e) => setConfig({ ...config, titleHi: e.target.value })} /></div>
              <div><label className="label">Subtitle (English)</label><input className="input" value={config.subtitleEn} onChange={(e) => setConfig({ ...config, subtitleEn: e.target.value })} /></div>
              <div><label className="label">Subtitle (हिन्दी)</label><input className="input" value={config.subtitleHi} onChange={(e) => setConfig({ ...config, subtitleHi: e.target.value })} /></div>
              <div><label className="label">Poster Greeting (English)</label><textarea className="input" rows={2} value={config.messageEn} onChange={(e) => setConfig({ ...config, messageEn: e.target.value })} /></div>
              <div><label className="label">Poster Greeting (हिन्दी)</label><textarea className="input" rows={2} value={config.messageHi} onChange={(e) => setConfig({ ...config, messageHi: e.target.value })} /></div>
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="label !mb-0">AI Poster Artwork Backdrop</label>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500">Contrast scrim</span>
                  <input
                    type="range"
                    min={0.25}
                    max={0.85}
                    step={0.05}
                    value={config.backdropStrength}
                    onChange={(e) => setConfig((c) => ({ ...c, backdropStrength: Number(e.target.value) }))}
                    className="w-24 accent-[var(--p1)]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-7">
                {AI_BACKDROPS.map((bg) => {
                  const selected = !config.customBgUrl && config.aiBackdrop === bg.id;
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => setConfig((c) => ({ ...c, aiBackdrop: bg.id, customBgUrl: null }))}
                      className={`group overflow-hidden rounded-xl border-2 text-left transition ${selected ? "border-[var(--p1)] ring-2 ring-[var(--p1)]/30" : "border-slate-200 dark:border-slate-700"}`}
                      title={bg.label}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={bg.id} alt={bg.label} className="h-14 w-full object-cover transition group-hover:scale-105" />
                      <span className="block truncate px-1.5 py-1 text-[10px] font-bold text-slate-600 dark:text-slate-300">{bg.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, aiBackdrop: null, customBgUrl: null }))}
                  className={`flex flex-col items-center justify-center rounded-xl border-2 p-1.5 text-center transition ${!config.customBgUrl && !config.aiBackdrop ? "border-[var(--p1)] ring-2 ring-[var(--p1)]/30" : "border-slate-200 dark:border-slate-700"}`}
                >
                  <span className="h-10 w-full rounded-lg" style={{ backgroundImage: `linear-gradient(135deg, ${config.from}, ${config.to})` }} />
                  <span className="mt-1 text-[10px] font-bold text-slate-600 dark:text-slate-300">Vector Gradient</span>
                </button>
              </div>
            </div>

            <div className="grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-5 dark:border-slate-800">
              <div>
                <label className="label">Poster Layout</label>
                <select className="input text-xs" value={config.layout} onChange={(e) => setConfig({ ...config, layout: e.target.value as PosterLayout })}>
                  <option value="royal">Royal Gold Arch</option>
                  <option value="spotlight">Glass Spotlight</option>
                  <option value="editorial">Editorial Luxury</option>
                </select>
              </div>
              <div>
                <label className="label">Vector Motif</label>
                <select className="input text-xs" value={config.motif} onChange={(e) => setConfig({ ...config, motif: e.target.value as FestivalMotif })}>
                  {MOTIFS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div><label className="label">Gradient Start</label><input type="color" className="h-[38px] w-full cursor-pointer rounded-xl border border-slate-200 p-1 dark:border-slate-700" value={config.from} onChange={(e) => setConfig({ ...config, from: e.target.value })} /></div>
              <div><label className="label">Gradient End</label><input type="color" className="h-[38px] w-full cursor-pointer rounded-xl border border-slate-200 p-1 dark:border-slate-700" value={config.to} onChange={(e) => setConfig({ ...config, to: e.target.value })} /></div>
              <div><label className="label">Accent Gold</label><input type="color" className="h-[38px] w-full cursor-pointer rounded-xl border border-slate-200 p-1 dark:border-slate-700" value={config.accent} onChange={(e) => setConfig({ ...config, accent: e.target.value })} /></div>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="btn-ghost cursor-pointer !py-1.5 text-xs">
                <ImagePlus size={14} /> Optional Background Photo
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => uploadBgImage(e.target.files?.[0])} />
              </label>
              {config.customBgUrl && (
                <button type="button" className="text-xs font-bold text-rose-500" onClick={() => setConfig((c) => ({ ...c, customBgUrl: null }))}>Remove background photo</button>
              )}
              <span className="text-slate-400">Your clinic logo, {clinic.doctor} ({clinic.doctorDegree}) &amp; contact details are embedded automatically.</span>
            </div>
          </div>

          {/* WHATSAPP MESSAGE CUSTOMIZER & AUDIENCE SEND */}
          <div className="card space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-bold"><Megaphone size={17} className="text-emerald-500" /> Customize WhatsApp Message &amp; Send</h2>
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Choose recipients">
                {([
                  ["single", <User key="i" size={14} />, "Single"],
                  ["multiple", <ListChecks key="i" size={14} />, `Multiple${selectedIds.length ? ` (${selectedIds.length})` : ""}`],
                  ["all", <Users key="i" size={14} />, `All Patients (${allWithPhone.length})`],
                  ["broadcast", <Radio key="i" size={14} />, "Broadcast"],
                ] as const).map(([mode, icon, label]) => (
                  <button
                    key={mode}
                    type="button"
                    role="tab"
                    aria-selected={targetMode === mode}
                    onClick={() => setTargetMode(mode)}
                    className={`btn !py-1.5 text-xs ${targetMode === mode ? "grad text-white" : "btn-ghost"}`}
                  >
                    {icon} {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex flex-wrap gap-1">
                {PLACEHOLDERS.map(([tok, label]) => (
                  <button
                    key={tok}
                    type="button"
                    onClick={() => insertPlaceholder(tok)}
                    className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {label}
                  </button>
                ))}
              </div>
              <textarea
                ref={msgRef}
                aria-label="Custom WhatsApp campaign message"
                className="input text-sm"
                rows={6}
                value={whatsappTemplate}
                onChange={(e) => setWhatsappTemplate(e.target.value)}
              />
            </div>

            <div className="rounded-xl bg-emerald-50/70 p-3 text-xs dark:bg-emerald-950/20">
              <p className="mb-1 font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Live WhatsApp Preview ({previewName})</p>
              <pre className="whitespace-pre-wrap font-sans text-slate-700 dark:text-slate-200">{previewText}</pre>
            </div>

            {targetMode === "single" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="label">Search Patient</label>
                  <PatientSearchField
                    value={singlePatientId}
                    patients={patients as SearchPatient[]}
                    emptyLabel="— Custom WhatsApp number below —"
                    placeholder="Search patient by name, phone or ID…"
                    ariaLabel="Search patient for WhatsApp campaign"
                    onChange={(pid, p) => {
                      if (p) setPatients((prev) => (prev.some((x) => x.id === p.id) ? prev : [p as Patient, ...prev]));
                      setSinglePatientId(pid);
                    }}
                  />
                </div>
                {!singlePatientId && (
                  <>
                    <div><label className="label">Name</label><input className="input" value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="Patient name" /></div>
                    <div><label className="label">WhatsApp Number *</label><input className="input" type="tel" value={customPhone} onChange={(e) => setCustomPhone(e.target.value)} placeholder="10-digit mobile" /></div>
                  </>
                )}
              </div>
            ) : targetMode === "multiple" ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="relative w-full min-w-0 sm:w-auto sm:min-w-[200px] sm:flex-1">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input className="input !py-1.5 !pl-8 text-xs" placeholder="Search patients by name, city, phone or ID…" value={patientFilter} onChange={(e) => setPatientFilter(e.target.value)} />
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[var(--p1)]"
                      checked={patientsWithPhone.length > 0 && patientsWithPhone.every((p) => selectedIds.includes(p.id))}
                      onChange={toggleAllFiltered}
                    />
                    {patientFilter.trim() ? `Select all shown (${patientsWithPhone.length})` : `Select All (${patientsWithPhone.length})`}
                  </label>
                  {selectedIds.length > 0 && (
                    <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={() => setSelectedIds([])}>Clear ({selectedIds.length})</button>
                  )}
                </div>
                {selectedPatients.length > 0 && (
                  <div className="flex max-h-20 flex-wrap gap-1 overflow-y-auto">
                    {selectedPatients.map((p) => (
                      <span key={p.id} className="inline-flex items-center gap-1 rounded-full bg-[var(--p1)]/10 px-2 py-0.5 text-[11px] font-semibold text-[var(--p1)]">
                        {p.firstName} {p.lastName ?? ""}
                        <button type="button" aria-label={`Remove ${p.firstName}`} onClick={() => setSelectedIds((s) => s.filter((x) => x !== p.id))}><X size={11} /></button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
                  {patientsWithPhone.length === 0 && <p className="p-4 text-center text-xs text-slate-400">No patients with phone numbers found.</p>}
                  {patientsWithPhone.map((p) => {
                    const checked = selectedIds.includes(p.id);
                    return (
                      <label key={p.id} className={`flex cursor-pointer items-center gap-3 px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 ${checked ? "bg-[var(--p1)]/5" : ""}`}>
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[var(--p1)]"
                          checked={checked}
                          onChange={() => setSelectedIds((s) => (checked ? s.filter((x) => x !== p.id) : [...s, p.id]))}
                        />
                        <span className="font-bold">{p.firstName} {p.lastName ?? ""}</span>
                        <span className="text-slate-500">{p.phone}</span>
                        {p.city && <span className="ml-auto text-slate-400">{p.city}</span>}
                      </label>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500"><b>{selectedIds.length}</b> patient(s) selected</p>
              </div>
            ) : targetMode === "all" ? (
              <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs dark:border-emerald-900 dark:bg-emerald-950/20">
                <Users size={20} className="shrink-0 text-emerald-600" />
                <p>The campaign is sent to <b>all {allWithPhone.length} patient(s)</b> who have a WhatsApp number saved. Each message is personalized with the patient&apos;s name. Patients who share a number get the message once.</p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3 text-xs text-sky-900 dark:border-sky-900 dark:bg-sky-950/20 dark:text-sky-100">
                  <p className="flex items-center gap-1.5 font-bold"><Radio size={14} /> WhatsApp Broadcast</p>
                  <p className="mt-1">Sends <b>one common message</b> to everyone (not personalized per patient). Without the WhatsApp Business API, WhatsApp opens so you can pick your Broadcast List or several contacts at once, and you can copy all numbers to create a Broadcast List.</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label">Broadcast To</label>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => setBroadcastAudience("all")} className={`btn flex-1 !py-1.5 text-xs ${broadcastAudience === "all" ? "grad text-white" : "btn-ghost"}`}>All Patients ({allWithPhone.length})</button>
                      <button type="button" onClick={() => setBroadcastAudience("selected")} className={`btn flex-1 !py-1.5 text-xs ${broadcastAudience === "selected" ? "grad text-white" : "btn-ghost"}`}>Selected ({selectedIds.length})</button>
                    </div>
                  </div>
                  <div>
                    <label className="label">Greeting name in message</label>
                    <input className="input" value={broadcastName} onChange={(e) => setBroadcastName(e.target.value)} placeholder="Valued Patient" />
                  </div>
                </div>
                {broadcastAudience === "selected" && (
              <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="relative w-full min-w-0 sm:w-auto sm:min-w-[200px] sm:flex-1">
                      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input className="input !py-1.5 !pl-8 text-xs" placeholder="Search patients by name, city, phone or ID…" value={patientFilter} onChange={(e) => setPatientFilter(e.target.value)} />
                    </div>
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-[var(--p1)]"
                        checked={patientsWithPhone.length > 0 && patientsWithPhone.every((p) => selectedIds.includes(p.id))}
                        onChange={toggleAllFiltered}
                      />
                      {patientFilter.trim() ? `Select all shown (${patientsWithPhone.length})` : `Select All (${patientsWithPhone.length})`}
                    </label>
                    {selectedIds.length > 0 && (
                      <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={() => setSelectedIds([])}>Clear ({selectedIds.length})</button>
                    )}
                  </div>
                  {selectedPatients.length > 0 && (
                    <div className="flex max-h-20 flex-wrap gap-1 overflow-y-auto">
                      {selectedPatients.map((p) => (
                        <span key={p.id} className="inline-flex items-center gap-1 rounded-full bg-[var(--p1)]/10 px-2 py-0.5 text-[11px] font-semibold text-[var(--p1)]">
                          {p.firstName} {p.lastName ?? ""}
                          <button type="button" aria-label={`Remove ${p.firstName}`} onClick={() => setSelectedIds((s) => s.filter((x) => x !== p.id))}><X size={11} /></button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
                    {patientsWithPhone.length === 0 && <p className="p-4 text-center text-xs text-slate-400">No patients with phone numbers found.</p>}
                    {patientsWithPhone.map((p) => {
                      const checked = selectedIds.includes(p.id);
                      return (
                        <label key={p.id} className={`flex cursor-pointer items-center gap-3 px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 ${checked ? "bg-[var(--p1)]/5" : ""}`}>
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-[var(--p1)]"
                            checked={checked}
                            onChange={() => setSelectedIds((s) => (checked ? s.filter((x) => x !== p.id) : [...s, p.id]))}
                          />
                          <span className="font-bold">{p.firstName} {p.lastName ?? ""}</span>
                          <span className="text-slate-500">{p.phone}</span>
                          {p.city && <span className="ml-auto text-slate-400">{p.city}</span>}
                        </label>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-500"><b>{selectedIds.length}</b> patient(s) selected</p>
                </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <p className="text-xs text-slate-400">Tip: click <b>Copy Image for WhatsApp</b> above first, then paste (Ctrl+V) the poster right into the WhatsApp chat!</p>
              <button
                type="button"
                className="btn-primary"
                disabled={sending || !can("notifications", "create")}
                onClick={sendCampaign}
              >
                <Send size={16} />
                {sending
                  ? "Preparing…"
                  : targetMode === "single"
                    ? "Send on WhatsApp"
                    : targetMode === "all"
                      ? `Send to All ${allWithPhone.length} Patient(s)`
                      : targetMode === "broadcast"
                        ? `Broadcast to ${broadcastAudience === "all" ? allWithPhone.length : selectedIds.length} Patient(s)`
                        : `Send to ${selectedIds.length} Selected Patient(s)`}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* SAVED CAMPAIGNS */}
      {savedCampaigns.length > 0 && (
        <div className="card p-5">
          <h3 className="mb-3 flex items-center gap-2 font-bold"><BookmarkCheck size={17} className="text-[var(--p1)]" /> Saved Festival &amp; Custom Campaigns</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {savedCampaigns.map((c) => (
              <div key={c.id} className="rounded-2xl border border-slate-200 p-3 dark:border-slate-700">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">{c.name}</p>
                    <p className="text-xs text-slate-500">{c.titleEn}{c.titleHi ? ` · ${c.titleHi}` : ""}</p>
                  </div>
                  <button type="button" className="text-rose-500 hover:text-rose-600" onClick={() => deleteCampaign(c.id)} aria-label="Delete saved campaign"><Trash2 size={15} /></button>
                </div>
                <button type="button" className="btn-ghost mt-3 w-full !py-1.5 text-xs" onClick={() => loadSavedCampaign(c)}>Load into Studio</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MANUAL BROADCAST QUEUE MODAL */}
      <Modal open={broadcastResults !== null} onClose={() => setBroadcastResults(null)} title={`WhatsApp Broadcast Queue (${broadcastResults?.length ?? 0} Patients)`} wide>
        {broadcastResults && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">
              <p>Click <b>Open WhatsApp</b> beside each patient to send their personalized message (or copy the poster image first and paste into each chat).</p>
              <span className="font-bold">{broadcastResults.filter((r) => r.opened || r.status === "sent").length} / {broadcastResults.length} opened/sent</span>
            </div>
            <div className="max-h-[55vh] divide-y divide-slate-100 overflow-y-auto rounded-2xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
              {broadcastResults.map((r, idx) => (
                <div key={`${r.phone}-${idx}`} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 font-bold">
                      {r.patientName}
                      <span className="font-mono text-xs text-slate-500">{r.phone}</span>
                      {(r.opened || r.status === "sent") && <span className="badge bg-emerald-100 text-emerald-700"><Check size={12} className="mr-1" /> Done</span>}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">{r.message}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="btn-ghost !py-1.5 text-xs"
                      onClick={() => { navigator.clipboard?.writeText(r.message); toast("Message copied"); }}
                    >
                      <Copy size={13} /> Copy
                    </button>
                    {r.link ? (
                      <a
                        href={r.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setBroadcastResults((list) => list?.map((x, i) => (i === idx ? { ...x, opened: true } : x)) ?? null)}
                        className="btn-primary !py-1.5 text-xs"
                      >
                        <ExternalLink size={13} /> Open WhatsApp
                      </a>
                    ) : r.status === "sent" ? (
                      <span className="flex items-center gap-1 text-xs font-bold text-emerald-600"><CheckCircle2 size={14} /> Sent</span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      {/* BROADCAST MODAL */}
      <Modal open={broadcastInfo !== null} onClose={() => setBroadcastInfo(null)} title={`WhatsApp Broadcast (${broadcastInfo?.total ?? 0} Patients)`} wide>
        {broadcastInfo && (
          <div className="space-y-4 text-sm">
            {broadcastInfo.cloudApi ? (
              <p className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">
                <CheckCircle2 size={14} className="mr-1 inline" /> Broadcast sent automatically to <b>{broadcastInfo.sentCount}</b> of <b>{broadcastInfo.total}</b> patient(s).
              </p>
            ) : (
              <ol className="list-decimal space-y-1 rounded-xl bg-emerald-50 p-3 pl-7 text-xs text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">
                <li>Optional: click <b>Copy All Numbers</b> and create a Broadcast List in WhatsApp with them (only contacts who saved your number receive broadcasts).</li>
                <li>Click <b>Open WhatsApp Broadcast</b> — the message is pre-filled; choose your Broadcast List or several contacts and press Send.</li>
                <li>Paste the copied poster image (Ctrl+V) into the chat to include it.</li>
              </ol>
            )}
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">Broadcast message</p>
              <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap font-sans text-xs text-slate-700 dark:text-slate-200">{broadcastInfo.message}</pre>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">Recipients ({broadcastInfo.phones.length})</p>
              <p className="max-h-24 overflow-y-auto font-mono text-xs text-slate-600 dark:text-slate-300">{broadcastInfo.phones.join(", ")}</p>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={() => { navigator.clipboard?.writeText(broadcastInfo.phones.join("\n")); toast("All numbers copied"); }}>
                <Copy size={13} /> Copy All Numbers
              </button>
              <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={() => { navigator.clipboard?.writeText(broadcastInfo.message); toast("Message copied"); }}>
                <Copy size={13} /> Copy Message
              </button>
              {!broadcastInfo.cloudApi && (
                <a href={broadcastInfo.shareLink} target="_blank" rel="noopener noreferrer" className="btn-primary !py-1.5 text-xs">
                  <ExternalLink size={13} /> Open WhatsApp Broadcast
                </a>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
