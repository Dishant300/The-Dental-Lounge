"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Loader2, Mic, MicOff, Sparkles, Trash2, Wand2 } from "lucide-react";
import { api, useAdmin } from "@/components/admin/context";

/* ------------------------------------------------------------------ */
/* Browser speech recognition (Web Speech API)                         */
/* ------------------------------------------------------------------ */

type SRAlternative = { transcript: string };
type SRResult = { isFinal: boolean; 0: SRAlternative; length: number };
type SREvent = { resultIndex: number; results: { length: number; [i: number]: SRResult } };
type SRInstance = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SREvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type SRCtor = new () => SRInstance;

function getSR(): SRCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const SCRIBE_LANGS = [
  { value: "en-IN", label: "English (India)" },
  { value: "hi-IN", label: "Hindi" },
  { value: "gu-IN", label: "Gujarati" },
  { value: "mr-IN", label: "Marathi" },
  { value: "pa-IN", label: "Punjabi" },
  { value: "bn-IN", label: "Bengali" },
  { value: "ta-IN", label: "Tamil" },
  { value: "te-IN", label: "Telugu" },
  { value: "kn-IN", label: "Kannada" },
  { value: "ml-IN", label: "Malayalam" },
  { value: "ur-IN", label: "Urdu" },
  { value: "en-US", label: "English (US)" },
];
const isEnglish = (lang: string) => lang.toLowerCase().startsWith("en");
const LANG_KEY = "scribe-lang";

const LANG_EVENT = "scribe-lang-change";
const subscribeLang = (cb: () => void) => {
  window.addEventListener(LANG_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(LANG_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};

/** Dictation language, remembered on this device and shared by every mic on the page. */
function useScribeLang() {
  const lang = useSyncExternalStore(subscribeLang, () => localStorage.getItem(LANG_KEY) || "en-IN", () => "en-IN");
  const setLang = (l: string) => {
    localStorage.setItem(LANG_KEY, l);
    window.dispatchEvent(new Event(LANG_EVENT));
  };
  return [lang, setLang] as const;
}

const noopSubscribe = () => () => {};

// Only one microphone session at a time across the page.
let active: { id: object; stop: () => void } | null = null;

/** Speech-to-text hook. `onFinal` receives each finalised phrase; `interim` holds the in-progress words. */
export function useSpeech(onFinal: (text: string) => void, lang: string) {
  const detected = useSyncExternalStore(noopSubscribe, () => !!getSR(), () => true);
  const [blocked, setBlocked] = useState(false);
  const supported = detected && !blocked;
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const recRef = useRef<SRInstance | null>(null);
  const wantRef = useRef(false);
  const finalRef = useRef(onFinal);
  const idRef = useRef<object>({});
  useEffect(() => { finalRef.current = onFinal; });

  const stop = useCallback(() => {
    wantRef.current = false;
    recRef.current?.stop();
    setListening(false);
    setInterim("");
    if (active?.id === idRef.current) active = null;
  }, []);

  const start = useCallback(() => {
    const SR = getSR();
    if (!SR) return setBlocked(true);
    if (active && active.id !== idRef.current) active.stop();
    active = { id: idRef.current, stop };
    setError("");
    const rec = new SR();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const t = r[0]?.transcript ?? "";
        if (r.isFinal) {
          if (t.trim()) finalRef.current(t.trim());
        } else live += t;
      }
      setInterim(live);
    };
    rec.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      wantRef.current = false;
      setError(
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "Microphone access is blocked. Allow the microphone for this site in your browser settings."
          : e.error === "network"
            ? "Speech recognition needs an internet connection."
            : `Speech recognition error: ${e.error}`,
      );
    };
    // Browsers end a session after a pause — keep listening until the user stops.
    rec.onend = () => {
      if (wantRef.current) {
        try { rec.start(); return; } catch { /* fall through */ }
      }
      setListening(false);
      setInterim("");
    };
    recRef.current = rec;
    wantRef.current = true;
    try {
      rec.start();
      setListening(true);
    } catch {
      setError("Could not start the microphone");
    }
  }, [lang, stop]);

  useEffect(() => () => { wantRef.current = false; recRef.current?.abort(); }, []);

  return { supported, listening, interim, error, start, stop, toggle: () => (wantRef.current ? stop() : start()) };
}

const joinText = (prev: string, add: string) => {
  const p = prev.replace(/\s+$/, "");
  if (!p) return add.charAt(0).toUpperCase() + add.slice(1);
  const sep = /[.!?]$/.test(p) ? " " : p.endsWith("\n") ? "" : " ";
  return p + sep + (/[.!?]$/.test(p) ? add.charAt(0).toUpperCase() + add.slice(1) : add);
};

/* ------------------------------------------------------------------ */
/* Text field / textarea with a dictation mic                          */
/* ------------------------------------------------------------------ */

export function DictationField({
  value,
  onChange,
  multiline,
  rows = 3,
  placeholder,
  ariaLabel,
}: {
  value: unknown;
  onChange: (v: string) => void;
  multiline?: boolean;
  rows?: number;
  placeholder?: string;
  ariaLabel?: string;
}) {
  const [lang] = useScribeLang();
  const text = String(value ?? "");
  const textRef = useRef(text);
  useEffect(() => { textRef.current = text; }, [text]);
  const [translating, setTranslating] = useState(0);
  const [tError, setTError] = useState("");
  // Phrases are translated in order, one after another, so the note keeps its sequence.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const appendText = (t: string) => {
    const next = joinText(textRef.current, t);
    textRef.current = next;
    onChange(next);
  };
  const sp = useSpeech((t) => {
    if (isEnglish(lang)) return appendText(t);
    setTranslating((n) => n + 1);
    queue.current = queue.current.then(async () => {
      try {
        const r = await api<{ english: string }>("/api/scribe", { method: "POST", json: { transcript: t, mode: "translate" } });
        setTError("");
        appendText(r.english?.trim() || t);
      } catch {
        setTError("Could not translate to English — original words were added instead.");
        appendText(t);
      } finally {
        setTranslating((n) => n - 1);
      }
    });
  }, lang);
  const shown = sp.listening && sp.interim ? joinText(text, sp.interim) : text;

  const mic = sp.supported ? (
    <button
      type="button"
      onClick={sp.toggle}
      title={sp.listening ? "Stop dictation" : "Dictate with Scribe"}
      aria-label={sp.listening ? "Stop dictation" : "Dictate with Scribe"}
      className={`absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-lg transition ${sp.listening ? "animate-pulse bg-rose-500 text-white" : "text-slate-400 hover:bg-slate-100 hover:text-[var(--p1)] dark:hover:bg-slate-800"}`}
    >
      {sp.listening ? <MicOff size={15} /> : <Mic size={15} />}
    </button>
  ) : null;

  return (
    <div>
      <div className="relative">
        {multiline ? (
          <textarea className="input !pr-10" rows={rows} aria-label={ariaLabel} value={shown} readOnly={sp.listening} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
        ) : (
          <input className="input !pr-10" aria-label={ariaLabel} value={shown} readOnly={sp.listening} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
        )}
        {mic}
      </div>
      {sp.listening && <p className="mt-1 text-[11px] font-semibold text-rose-500">● Listening… tap the mic to stop{!isEnglish(lang) && " — words are added in English"}</p>}
      {translating > 0 && <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500"><Loader2 size={11} className="animate-spin" /> Translating to English…</p>}
      {tError && <p className="mt-1 text-[11px] text-amber-600">{tError}</p>}
      {sp.error && <p className="mt-1 text-[11px] text-rose-500">{sp.error}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Visit Scribe: dictate the whole visit → fill treatment details      */
/* ------------------------------------------------------------------ */

export type ScribeFill = {
  englishTranscript?: string;
  chiefComplaint?: string;
  diagnosis?: string;
  toothNumbers?: string;
  procedure?: string;
  treatmentId?: number | null;
  procedureNotes?: string;
  prescription?: string;
  followUpDate?: string;
  followUpTime?: string;
  status?: string;
};

const FILL_LABELS: Record<string, string> = {
  chiefComplaint: "Chief complaint",
  diagnosis: "Diagnosis",
  toothNumbers: "Tooth no(s)",
  procedure: "Procedure",
  procedureNotes: "Procedure notes",
  prescription: "Prescription",
  followUpDate: "Follow-up",
  status: "Status",
};

export function ScribePanel({
  form,
  onApply,
}: {
  form: Record<string, unknown>;
  onApply: (patch: Record<string, unknown>) => void;
}) {
  const { toast } = useAdmin();
  const [lang, setLang] = useScribeLang();
  const [transcript, setTranscript] = useState("");
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<string[]>([]);
  const [english, setEnglish] = useState("");
  const sp = useSpeech((t) => setTranscript((prev) => joinText(prev, t)), lang);

  async function organize() {
    if (sp.listening) sp.stop();
    const text = (transcript + (sp.interim ? " " + sp.interim : "")).trim();
    if (!text) return toast("Dictate the visit first", "err");
    setBusy(true);
    setEnglish("");
    try {
      const existing: Record<string, unknown> = {};
      for (const k of ["chiefComplaint", "diagnosis", "toothNumbers", "treatmentName", "procedureNotes", "prescription"]) existing[k] = form[k];
      const r = await api<ScribeFill>("/api/scribe", { method: "POST", json: { transcript: text, visitDate: form.date, existing } });
      const patch: Record<string, unknown> = {};
      const append = (key: string, v?: string) => {
        if (!v) return;
        const prev = String(form[key] ?? "").trim();
        patch[key] = prev && !prev.includes(v) ? `${prev}\n${v}` : v;
      };
      const replace = (key: string, v?: string) => { if (v) patch[key] = v; };
      replace("chiefComplaint", r.chiefComplaint);
      replace("diagnosis", r.diagnosis);
      replace("toothNumbers", r.toothNumbers);
      append("procedureNotes", r.procedureNotes);
      append("prescription", r.prescription);
      replace("followUpDate", r.followUpDate);
      replace("followUpTime", r.followUpTime);
      replace("status", r.status);
      if (r.treatmentId) patch.treatmentId = String(r.treatmentId);
      if (r.procedure) patch.treatmentName = r.procedure;
      const filled = Object.keys(r).filter((k) => FILL_LABELS[k]).map((k) => FILL_LABELS[k]);
      if (!Object.keys(patch).length) {
        toast("Scribe found no treatment details in the dictation", "err");
        return;
      }
      onApply(patch);
      setLast(filled);
      setEnglish(r.englishTranscript && r.englishTranscript !== text ? r.englishTranscript : "");
      setTranscript("");
      toast(`Scribe filled: ${filled.join(", ")} — please review before saving`);
    } catch (err) {
      toast((err as Error).message, "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grad-soft rounded-2xl border border-[var(--p1)]/30 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="grad grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white"><Sparkles size={15} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-900 dark:text-white">Scribe</p>
          <p className="text-[11px] leading-tight text-slate-600 dark:text-slate-300">Speak the visit in any language — complaint, findings, tooth, procedure, medicines, next visit — and Scribe fills the treatment details in English.</p>
        </div>
        <select className="input !w-auto !py-1 text-xs" aria-label="Dictation language" value={lang} onChange={(e) => setLang(e.target.value)} disabled={sp.listening}>
          {SCRIBE_LANGS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
        </select>
      </div>

      {!sp.supported ? (
        <p className="mt-2 text-xs text-amber-600">Speech recognition isn&apos;t available in this browser. Use Chrome, Edge or Safari — or type/paste notes below and Scribe still fills the details.</p>
      ) : null}

      <div className="relative mt-2">
        <textarea
          className="input text-sm"
          rows={3}
          aria-label="Scribe dictation"
          value={sp.listening && sp.interim ? joinText(transcript, sp.interim) : transcript}
          readOnly={sp.listening}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="e.g. Patient complains of pain in lower right back tooth since three days. Deep caries with 46, tender on percussion. Diagnosis irreversible pulpitis. Started RCT, access opening done under LA, working length 21 mm. Amoxicillin 500 thrice daily for 5 days. Review after one week."
        />
        {sp.listening && <span className="absolute right-2 top-2 flex items-center gap-1 text-[11px] font-bold text-rose-500"><span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" /> Listening</span>}
      </div>
      {sp.error && <p className="mt-1 text-[11px] text-rose-500">{sp.error}</p>}

      <div className="mt-2 flex flex-wrap items-center gap-2">
        {sp.supported && (
          <button type="button" className={sp.listening ? "btn-ghost !border-rose-400 !py-1.5 text-xs !text-rose-600" : "btn-ghost !py-1.5 text-xs"} onClick={sp.toggle} disabled={busy}>
            {sp.listening ? <><MicOff size={14} /> Stop</> : <><Mic size={14} /> {transcript ? "Continue dictating" : "Start dictating"}</>}
          </button>
        )}
        <button type="button" className="btn-primary !py-1.5 text-xs" onClick={organize} disabled={busy || (!transcript.trim() && !sp.interim)}>
          {busy ? <><Loader2 size={14} className="animate-spin" /> Filling…</> : <><Wand2 size={14} /> Fill treatment details</>}
        </button>
        {transcript && !sp.listening && (
          <button type="button" className="btn-ghost !px-2 !py-1.5 text-xs" aria-label="Clear dictation" title="Clear dictation" onClick={() => setTranscript("")} disabled={busy}><Trash2 size={14} /></button>
        )}
        {last.length > 0 && <span className="text-[11px] text-emerald-600 dark:text-emerald-400">✓ Filled {last.join(", ")}</span>}
      </div>
      {english && (
        <div className="mt-2 rounded-xl border border-slate-200 bg-white/70 p-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-200">
          <p className="mb-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">English translation</p>
          {english}
        </div>
      )}
    </div>
  );
}
