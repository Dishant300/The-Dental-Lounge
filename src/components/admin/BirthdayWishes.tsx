"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Cake, Download, MessageCircle, Save, Share2, Sparkles, CheckCircle2, Wand2 } from "lucide-react";
import { api, useAdmin } from "@/components/admin/context";
import { Modal } from "@/components/admin/ui";
import { deliverAppointmentWhatsApp, reserveAppointmentWhatsApp, type WhatsAppTargetResult } from "@/components/admin/appointment-whatsapp";
import { BIRTHDAY_PRESETS, BIRTHDAY_WINDOW_DAYS, DEFAULT_BIRTHDAY_MESSAGE, birthdayText } from "@/lib/birthday";
import type { ClinicInfo } from "@/lib/notify";

export type BirthdayRow = {
  id: number;
  firstName: string;
  lastName: string | null;
  phone: string | null;
  dob: string | null;
  patientCode: string | null;
  date: string;
  daysAway: number;
  turning: number | null;
  wished: boolean;
};

function whenLabel(b: BirthdayRow) {
  if (b.daysAway === 0) return "Today";
  if (b.daysAway === 1) return "Tomorrow";
  return new Date(`${b.date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

function fullName(b: BirthdayRow) {
  return [b.firstName, b.lastName].filter(Boolean).join(" ").trim();
}

/** Turns an edited message back into a reusable template (patient & clinic details → placeholders). */
function templatize(message: string, b: BirthdayRow, clinic: ClinicInfo) {
  const doctor = `${clinic.doctor}${clinic.doctorDegree ? ` (${clinic.doctorDegree})` : ""}`;
  const first = b.firstName.trim().replace(/^(mr|mrs|ms|miss|dr|shri|smt)\.?\s+/i, "").split(/\s+/)[0];
  const pairs: [string, string][] = [
    [fullName(b), "{{patient_name}}"],
    [doctor, "{{doctor}}"],
    [clinic.name, "{{clinic_name}}"],
    [clinic.phone, "{{clinic_phone}}"],
    [clinic.address, "{{clinic_address}}"],
    [first, "{{first_name}}"],
  ];
  let out = message;
  for (const [from, to] of pairs.filter(([f]) => f && f.length > 1).sort((a, b) => b[0].length - a[0].length)) {
    out = out.split(from).join(to);
  }
  return out;
}

function readThemeColors() {
  if (typeof window === "undefined") return ["#0ea5e9", "#6366f1"];
  const cs = getComputedStyle(document.documentElement);
  return [cs.getPropertyValue("--p1").trim() || "#0ea5e9", cs.getPropertyValue("--p2").trim() || "#6366f1"];
}

function BirthdayCard({ patient, clinic, canvasRef, onRendered }: { patient: BirthdayRow; clinic: ClinicInfo; canvasRef: React.RefObject<HTMLCanvasElement | null>; onRendered?: (png: Blob | null) => void }) {
  const [logo, setLogo] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => setLogo(img);
    img.onerror = () => setLogo(null);
    img.src = "/api/logo";
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const W = 1080, H = 1080;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const [c1, c2] = readThemeColors();

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, c1); bg.addColorStop(1, c2);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    // Soft glow + deterministic confetti
    const glow = ctx.createRadialGradient(W / 2, 420, 50, W / 2, 420, 620);
    glow.addColorStop(0, "rgba(255,255,255,0.35)"); glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    let seed = patient.id * 9301 + 49297;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const confetti = ["#fde68a", "#fbcfe8", "#ffffff", "#a7f3d0", "#fecaca", "#c7d2fe"];
    for (let i = 0; i < 90; i++) {
      ctx.save();
      ctx.globalAlpha = 0.55 + rnd() * 0.45;
      ctx.fillStyle = confetti[i % confetti.length];
      ctx.translate(rnd() * W, rnd() * H);
      ctx.rotate(rnd() * Math.PI);
      if (i % 3 === 0) { ctx.beginPath(); ctx.arc(0, 0, 4 + rnd() * 6, 0, Math.PI * 2); ctx.fill(); }
      else ctx.fillRect(-8, -3, 16 + rnd() * 10, 6);
      ctx.restore();
    }

    // White card
    const pad = 70;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.25)"; ctx.shadowBlur = 40; ctx.shadowOffsetY = 12;
    ctx.fillStyle = "rgba(255,255,255,0.96)";
    ctx.beginPath(); ctx.roundRect(pad, 190, W - pad * 2, H - 190 - pad, 48); ctx.fill();
    ctx.restore();

    // Logo badge
    const R = 120, cx = W / 2, cy = 200;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.2)"; ctx.shadowBlur = 24;
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (logo) {
      const s = Math.min((R * 1.5) / logo.width, (R * 1.5) / logo.height);
      const lw = logo.width * s, lh = logo.height * s;
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R - 8, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(logo, cx - lw / 2, cy - lh / 2, lw, lh);
      ctx.restore();
    } else {
      ctx.font = "100px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("🦷", cx, cy + 6);
    }

    const fit = (text: string, max: number, size: number, weight = "800", family = "Inter, Arial, sans-serif") => {
      let s = size;
      do { ctx.font = `${weight} ${s}px ${family}`; s -= 2; } while (ctx.measureText(text).width > max && s > 20);
    };
    ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";

    ctx.font = "64px serif"; ctx.fillText("🎂 🎈 🎉", W / 2, 430);

    const grad = ctx.createLinearGradient(200, 0, W - 200, 0);
    grad.addColorStop(0, c1); grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    fit("Happy Birthday", W - 220, 112, "900", "Georgia, 'Times New Roman', serif");
    ctx.fillText("Happy Birthday", W / 2, 560);

    ctx.fillStyle = "#0f172a";
    fit(fullName(patient), W - 260, 76, "800");
    ctx.fillText(fullName(patient), W / 2, 660);

    if (patient.turning) {
      ctx.fillStyle = c2;
      ctx.font = "700 34px Inter, Arial, sans-serif";
      ctx.fillText(`Cheers to ${patient.turning} beautiful years ✨`, W / 2, 720);
    }

    ctx.fillStyle = "#475569";
    ctx.font = "italic 500 34px Georgia, serif";
    ctx.fillText("Wishing you a lifetime of healthy, happy smiles", W / 2, patient.turning ? 785 : 750);

    // Divider + signature
    ctx.strokeStyle = "rgba(100,116,139,0.35)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(260, 850); ctx.lineTo(W - 260, 850); ctx.stroke();
    ctx.fillStyle = "#0f172a";
    const doc = `${clinic.doctor}${clinic.doctorDegree ? `, ${clinic.doctorDegree}` : ""}`;
    fit(doc, W - 260, 40, "800");
    ctx.fillText(doc, W / 2, 910);
    ctx.fillStyle = c2;
    fit(clinic.name, W - 260, 34, "700");
    ctx.fillText(clinic.name, W / 2, 958);
    canvas.toBlob((b) => onRendered?.(b), "image/png");
  }, [canvasRef, clinic, logo, patient, onRendered]);

  useEffect(() => { draw(); }, [draw]);
  return <canvas ref={canvasRef} className="block h-auto w-full rounded-2xl border border-slate-200 shadow-lg dark:border-slate-700" aria-label="Birthday greeting card preview" />;
}

function BirthdayComposer({ patient, onClose, onSent }: { patient: BirthdayRow; onClose: () => void; onSent: () => void }) {
  const { clinic, setClinic, can, toast, openWhatsAppModal } = useAdmin();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const savedTemplate = clinic.birthdayMessage || DEFAULT_BIRTHDAY_MESSAGE;
  const initialPreset = BIRTHDAY_PRESETS.find((p) => p.template === savedTemplate)?.id ?? "saved";
  const [preset, setPreset] = useState(initialPreset);
  const render = useCallback((tpl: string) => birthdayText(patient, clinic, tpl), [patient, clinic]);
  const [message, setMessage] = useState(() => render(savedTemplate));
  const [busy, setBusy] = useState(false);
  // The finished card as PNG, ready before the click so it can be shared / copied without losing the user gesture.
  const [cardPng, setCardPng] = useState<Blob | null>(null);
  const [cloudApi, setCloudApi] = useState(false);
  useEffect(() => {
    api<{ cloudApi: boolean }>("/api/patients/birthday").then((r) => setCloudApi(Boolean(r.cloudApi))).catch(() => {});
  }, []);

  const choose = (id: string) => {
    setPreset(id);
    const tpl = id === "saved" ? savedTemplate : BIRTHDAY_PRESETS.find((p) => p.id === id)?.template ?? savedTemplate;
    setMessage(render(tpl));
  };
  const surprise = () => {
    const others = BIRTHDAY_PRESETS.filter((p) => p.id !== preset);
    choose(others[Math.floor(Math.random() * others.length)].id);
  };

  const cardBlob = () =>
    new Promise<Blob | null>((resolve) => (canvasRef.current ? canvasRef.current.toBlob(resolve, "image/png") : resolve(null)));
  const fileName = `birthday-${patient.firstName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;

  const cardFile = () => (cardPng ? new File([cardPng], fileName, { type: "image/png" }) : null);
  const isMobile = () => typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
  const logShared = () => api("/api/patients/birthday", { method: "POST", json: { patientId: patient.id, message, logOnly: true } }).then(onSent).catch(() => {});

  /** Puts the card on the clipboard so it can be pasted straight into the WhatsApp chat. */
  async function copyCardImage() {
    if (!cardPng || typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) return false;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": cardPng })]);
      return true;
    } catch {
      return false;
    }
  }

  async function sendWhatsApp() {
    if (!patient.phone?.trim()) return toast("No mobile number saved for this patient", "err");

    // Phones without the WhatsApp Cloud API: the share sheet is the only way to send the card and the message together.
    const file = cardFile();
    if (!cloudApi && isMobile() && file && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text: message, title: `Happy Birthday ${patient.firstName}` });
        toast("Birthday card & wish shared 🎉");
        logShared();
        onClose();
      } catch (e) {
        if ((e as Error)?.name !== "AbortError") toast("Could not open the share sheet — use Download Card instead", "err");
      }
      return;
    }

    // Computers: copy the card so it can be pasted into the chat that opens with the message ready.
    const copied = cloudApi ? false : await copyCardImage();
    const reservation = reserveAppointmentWhatsApp(patient.phone, null, "feedback");
    setBusy(true);
    try {
      const card = canvasRef.current?.toDataURL("image/jpeg", 0.9);
      const r = await api<{ results: WhatsAppTargetResult[] }>("/api/patients/birthday", { method: "POST", json: { patientId: patient.id, message, card } });
      const { items, sent, blocked } = deliverAppointmentWhatsApp(reservation, r.results);
      if (sent) toast("Birthday card & wish sent on WhatsApp 🎉");
      else {
        const pasted = copied || (await copyCardImage());
        if (pasted) toast("WhatsApp opened — the card image is copied, press Ctrl+V (⌘V on Mac) in the chat to attach it, then send 🎂");
        else { downloadCard(); toast("WhatsApp opened — the card was downloaded, attach it in the chat and send 🎂"); }
      }
      if (blocked || !sent) openWhatsAppModal({ title: "Birthday Wish", subtitle: `${fullName(patient)} · ${whenLabel(patient)}`, items });
      onSent();
      onClose();
    } catch (e) {
      try { reservation.patient?.close(); } catch {}
      toast((e as Error).message, "err");
    } finally { setBusy(false); }
  }

  async function shareCard() {
    const blob = await cardBlob();
    if (!blob) return;
    const file = new File([blob], fileName, { type: "image/png" });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: message, title: `Happy Birthday ${patient.firstName}` });
        // Log the wish so the dashboard shows it as sent.
        api("/api/patients/birthday", { method: "POST", json: { patientId: patient.id, message, logOnly: true } }).then(onSent).catch(() => {});
        return;
      }
    } catch { return; }
    downloadCard(blob);
    try { await navigator.clipboard.writeText(message); toast("Card downloaded & message copied — attach it in WhatsApp"); } catch { toast("Card downloaded — attach it in WhatsApp"); }
  }

  async function downloadCard(existing?: Blob | null) {
    const blob = existing ?? (await cardBlob());
    if (!blob) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  async function saveDefault() {
    const tpl = templatize(message, patient, clinic);
    try {
      const r = await api<{ clinic?: ClinicInfo }>("/api/settings", { method: "PUT", json: { clinic: { birthdayMessage: tpl } } });
      setClinic(r?.clinic ?? { ...clinic, birthdayMessage: tpl });
      toast("Saved as your default birthday message");
    } catch (e) { toast((e as Error).message, "err"); }
  }

  return (
    <Modal open onClose={onClose} title={`🎂 Birthday Wish – ${fullName(patient)}`} wide>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-3">
          <BirthdayCard patient={patient} clinic={clinic} canvasRef={canvasRef} onRendered={setCardPng} />
          <p className="text-xs text-slate-500">
            This card is attached to the wish automatically when you press <b>Send on WhatsApp</b>
            {cloudApi ? "." : " — on a phone it opens the share sheet with the card and message, on a computer the card is copied so you can paste it into the chat."}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-ghost flex-1" onClick={shareCard}><Share2 size={16} /> Share Card</button>
            <button type="button" className="btn-ghost flex-1" onClick={() => downloadCard()}><Download size={16} /> Download Card</button>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="label !mb-0">Message style</label>
              <button type="button" className="text-xs font-bold text-[var(--p2)] dark:text-[var(--p1)]" onClick={surprise}><Wand2 size={12} className="inline" /> Surprise me</button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {initialPreset === "saved" && (
                <button type="button" onClick={() => choose("saved")} className={`rounded-full border px-3 py-1 text-xs font-semibold ${preset === "saved" ? "grad border-transparent text-white" : "border-slate-200 dark:border-slate-700"}`}>⭐ My default</button>
              )}
              {BIRTHDAY_PRESETS.map((p) => (
                <button key={p.id} type="button" onClick={() => choose(p.id)} className={`rounded-full border px-3 py-1 text-xs font-semibold ${preset === p.id ? "grad border-transparent text-white" : "border-slate-200 dark:border-slate-700"}`}>
                  {p.emoji} {p.name}
                </button>
              ))}
            </div>
          </div>
          <div className="flex min-h-0 flex-1 flex-col">
            <label className="label">WhatsApp message (edit freely)</label>
            <textarea className="input min-h-[260px] flex-1 font-sans text-sm" value={message} onChange={(e) => setMessage(e.target.value)} />
          </div>
          <p className="text-xs text-slate-500">To: {patient.phone || "no mobile number saved"}</p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {can("settings", "edit") && <button type="button" className="btn-ghost" onClick={saveDefault} title="Use this message for future birthdays"><Save size={16} /> Save as default</button>}
            <button type="button" className="btn-primary" disabled={busy || !patient.phone?.trim() || !message.trim()} onClick={sendWhatsApp}>
              <MessageCircle size={16} /> {busy ? "Sending…" : "Send on WhatsApp"}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function UpcomingBirthdays({ birthdays, onChange }: { birthdays: BirthdayRow[]; onChange: () => void }) {
  const [active, setActive] = useState<BirthdayRow | null>(null);
  const todayCount = useMemo(() => birthdays.filter((b) => b.daysAway === 0).length, [birthdays]);

  return (
    <div className="card p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-bold"><Cake size={16} className="text-pink-500" /> Upcoming Birthdays</h3>
        <span className="text-xs text-slate-400">Next {BIRTHDAY_WINDOW_DAYS} days{todayCount ? ` · ${todayCount} today 🎉` : ""}</span>
      </div>
      {birthdays.length === 0 && (
        <p className="py-4 text-center text-sm text-slate-400">No patient birthdays in the next {BIRTHDAY_WINDOW_DAYS} days. Add a date of birth to patient profiles to see them here.</p>
      )}
      <div className="space-y-2">
        {birthdays.map((b) => (
          <div key={b.id} className={`flex items-center gap-3 rounded-xl p-3 text-sm ${b.daysAway === 0 ? "grad-soft border border-[var(--p1)]/30" : "bg-slate-50 dark:bg-slate-800/50"}`}>
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg ${b.daysAway === 0 ? "grad text-white" : "bg-pink-100 dark:bg-pink-900/30"}`}>{b.daysAway === 0 ? "🎂" : "🎈"}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{fullName(b)}</p>
              <p className="truncate text-xs text-slate-500">
                <span className={b.daysAway === 0 ? "font-bold text-pink-600 dark:text-pink-400" : ""}>{whenLabel(b)}</span>
                {b.turning ? ` · turns ${b.turning}` : ""}{b.phone ? ` · ${b.phone}` : " · no mobile"}
              </p>
            </div>
            {b.wished ? (
              <button type="button" className="badge shrink-0 bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" title="Send again" onClick={() => setActive(b)}><CheckCircle2 size={12} className="mr-1" /> Wished</button>
            ) : (
              <button type="button" className="btn-primary shrink-0 !px-3 !py-1.5 text-xs" onClick={() => setActive(b)}><Sparkles size={14} /> Wish</button>
            )}
          </div>
        ))}
      </div>
      {active && <BirthdayComposer patient={active} onClose={() => setActive(null)} onSent={onChange} />}
    </div>
  );
}
