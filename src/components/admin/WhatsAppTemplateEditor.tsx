"use client";

import { useMemo, useRef, useState } from "react";
import { patientIdPrefix } from "@/lib/clinic-id";
import { RotateCcw, Smile, Eye } from "lucide-react";
import type { ClinicInfo } from "@/lib/notify";
import {
  REGISTRATION_PLACEHOLDERS,
  SAMPLE_APPOINTMENT,
  SAMPLE_PATIENT,
  TEMPLATE_PLACEHOLDERS,
  TEMPLATE_PRESETS,
  appointmentFeedbackText,
  doctorAppointmentText,
  patientAppointmentText,
  patientRegistrationText,
  type TemplateKind,
} from "@/lib/message-templates";

/** Emojis and text icons that render natively inside WhatsApp messages. */
const EMOJI_GROUPS: { id: string; label: string; items: string[] }[] = [
  { id: "smileys", label: "😊 Smileys", items: ["😊", "😁", "😃", "🙂", "😍", "🥰", "😇", "🤗", "😎", "🤩", "😌", "😉", "😬", "😟", "🥳", "👋", "🙏", "👍", "👏", "💪", "🙋", "🙌", "🤝", "✌️"] },
  { id: "dental", label: "🦷 Dental & Health", items: ["🦷", "🪥", "🧵", "🪞", "👩‍⚕️", "👨‍⚕️", "🩺", "💉", "💊", "🩹", "🩻", "🔬", "🧪", "🏥", "😷", "🧊", "💧", "🍎", "🥛", "🍋", "🧸", "👑", "🔩", "🛠️"] },
  { id: "celebrate", label: "🎉 Celebrate", items: ["🎉", "🎊", "✨", "🌟", "⭐", "💫", "🎁", "🎈", "🏆", "🥇", "💐", "🌸", "🌺", "🌈", "☀️", "🌤️", "🌙", "🔥", "💙", "💚", "💛", "🧡", "❤️", "💖"] },
  { id: "info", label: "📌 Info Icons", items: ["🪪", "🆔", "📅", "🗓️", "⏰", "⌛", "⏳", "🕘", "📍", "🗺️", "📞", "📱", "📲", "💬", "📧", "🔗", "🌐", "📄", "🧾", "💳", "💰", "🔔", "📢", "💡"] },
  { id: "status", label: "✅ Status & Arrows", items: ["✅", "☑️", "✔️", "❌", "⚠️", "❗", "❓", "🔄", "🔁", "🆕", "🆓", "🔝", "👉", "👇", "👆", "➡️", "⬇️", "➜", "➤", "▶️", "🔹", "🔸", "🟢", "🔴"] },
  { id: "symbols", label: "★ Text Icons", items: ["★", "☆", "✦", "✧", "❖", "◆", "◇", "●", "○", "•", "▪", "►", "✓", "✗", "☎", "✉", "✆", "⌚", "⚕", "♥", "♡", "☺", "✿", "❀"] },
  { id: "dividers", label: "━ Dividers", items: ["━━━━━━━━━━━━━━━", "┏━━━━━━━━━━━━━━━┓", "┗━━━━━━━━━━━━━━━┛", "─────────────", "• • • • • • • •", "✦ ✦ ✦", "〰️〰️〰️〰️", "▬▬▬▬▬▬▬▬"] },
];

const PREVIEW_STATUSES = ["pending", "confirmed", "completed", "cancelled", "no-show", "rescheduled"] as const;

/** Render WhatsApp *bold* and _italic_ markers for the preview bubble. */
function formatWhatsApp(text: string) {
  const parts = text.split(/(\*[^*\n]+\*|_[^_\n]+_)/g);
  return parts.map((p, i) => {
    if (/^\*[^*]+\*$/.test(p)) return <strong key={i}>{p.slice(1, -1)}</strong>;
    if (/^_[^_]+_$/.test(p)) return <em key={i}>{p.slice(1, -1)}</em>;
    return <span key={i}>{p}</span>;
  });
}

export function WhatsAppTemplateEditor({
  kind,
  label,
  clinic,
  editable,
  onChange,
}: {
  kind: TemplateKind;
  label: string;
  clinic: ClinicInfo;
  editable: boolean;
  onChange: (value: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [previewStatus, setPreviewStatus] = useState<(typeof PREVIEW_STATUSES)[number]>("confirmed");
  const [showEmoji, setShowEmoji] = useState(false);
  const [emojiGroup, setEmojiGroup] = useState(EMOJI_GROUPS[0].id);
  const placeholders = kind === "patientRegistrationMessage" ? REGISTRATION_PLACEHOLDERS : TEMPLATE_PLACEHOLDERS;
  const value = String(clinic[kind] ?? "");
  const presets = TEMPLATE_PRESETS[kind];
  const activePreset = presets.find((p) => p.template.trim() === value.trim())?.id;

  const preview = useMemo(() => {
    if (kind === "patientRegistrationMessage") {
      return patientRegistrationText({ ...SAMPLE_PATIENT, patientCode: `${patientIdPrefix(clinic)}-2611-K9Q2` }, { ...clinic, [kind]: value }, typeof window === "undefined" ? "" : window.location.origin);
    }
    const today = new Date();
    const tomorrow = new Date(today.getTime() + 86_400_000);
    const iso = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;
    const realStatus = previewStatus === "rescheduled" ? "confirmed" : previewStatus;
    const sample = { ...SAMPLE_APPOINTMENT, date: iso, status: realStatus };
    const c = { ...clinic, [kind]: value };
    if (kind === "feedbackMessage") return appointmentFeedbackText(sample, c);
    const override = previewStatus === "rescheduled" ? "rescheduled" : undefined;
    return kind === "doctorAppointmentMessage" ? doctorAppointmentText(sample, c, override) : patientAppointmentText(sample, c, override);
  }, [clinic, kind, value, previewStatus]);

  function insert(text: string) {
    const el = ref.current;
    if (!el) return onChange(value + text);
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const next = value.slice(0, start) + text + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + text.length, start + text.length);
    });
  }

  return (
    <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <label className="label !mb-0">{label}</label>
        {editable && (
          <button type="button" className="btn-ghost !px-2 !py-1 text-xs" onClick={() => onChange(presets[0].template)} title="Reset to the recommended template">
            <RotateCcw size={14} /> Reset
          </button>
        )}
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            disabled={!editable}
            title={p.description}
            onClick={() => onChange(p.template)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
              activePreset === p.id
                ? "border-transparent bg-[var(--p1)] text-white shadow"
                : "border-slate-200 bg-white text-slate-600 hover:border-[var(--p1)] hover:text-[var(--p1)] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            }`}
          >
            {p.emoji} {p.name}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
        <div>
          <textarea
            ref={ref}
            className="input font-mono text-xs leading-relaxed"
            rows={14}
            disabled={!editable}
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
          {editable && (
            <>
              <div className="mt-2 flex items-center gap-2">
                <button type="button" className="btn-ghost !px-2 !py-1 text-xs" onClick={() => setShowEmoji((s) => !s)}>
                  <Smile size={14} /> Emojis & Icons
                </button>
                <span className="text-[11px] text-slate-400">Use *bold* and _italic_ like WhatsApp.</span>
              </div>
              {showEmoji && (
                <div className="mt-2 rounded-xl border border-slate-200 p-2 dark:border-slate-700">
                  <div className="mb-2 flex flex-wrap gap-1">
                    {EMOJI_GROUPS.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setEmojiGroup(g.id)}
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${emojiGroup === g.id ? "bg-[var(--p1)] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"}`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex max-h-40 flex-wrap gap-1 overflow-y-auto">
                    {(EMOJI_GROUPS.find((g) => g.id === emojiGroup) ?? EMOJI_GROUPS[0]).items.map((e) => (
                      <button
                        key={e}
                        type="button"
                        title={e}
                        className={`rounded-lg px-1.5 py-0.5 hover:bg-slate-100 dark:hover:bg-slate-800 ${emojiGroup === "dividers" ? "font-mono text-xs" : "text-lg"}`}
                        onClick={() => insert(emojiGroup === "dividers" ? `${e}\n` : e)}
                      >
                        {e}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="mt-2 flex flex-wrap gap-1">
                {placeholders.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    title={p.label}
                    onClick={() => insert(`{{${p.key}}}`)}
                    className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 hover:bg-[var(--p1)] hover:text-white dark:bg-slate-800 dark:text-slate-300"
                  >
                    {p.key}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="flex flex-col">
          <div className="mb-2 flex flex-wrap items-center gap-1 text-xs text-slate-500">
            <Eye size={14} /> Live preview
            {kind !== "feedbackMessage" && kind !== "patientRegistrationMessage" && (
              <select className="input !ml-auto !w-auto !py-1 text-xs" value={previewStatus} onChange={(e) => setPreviewStatus(e.target.value as typeof previewStatus)}>
                {PREVIEW_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            )}
          </div>
          <div
            className="flex-1 rounded-2xl p-3"
            style={{ background: "#e5ddd5", backgroundImage: "radial-gradient(rgba(0,0,0,.04) 1px, transparent 1px)", backgroundSize: "12px 12px" }}
          >
            <div className="relative ml-auto max-w-[92%] whitespace-pre-wrap break-words rounded-xl rounded-tr-none bg-[#dcf8c6] px-3 py-2 text-[13px] leading-snug text-slate-900 shadow-sm">
              {formatWhatsApp(preview)}
              <div className="mt-1 text-right text-[10px] text-slate-500">10:30 ✓✓</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
