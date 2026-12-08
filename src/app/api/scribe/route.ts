import Anthropic from "@anthropic-ai/sdk";
import { db } from "@/db";
import { treatments } from "@/db/schema";
import { HttpError, handleError, requirePermission } from "@/lib/auth";

export const dynamic = "force-dynamic";

const MODEL = "claude-sonnet-5-5";

type ScribeResult = {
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
  status?: "planned" | "in-progress" | "completed";
};

const FIELDS = `{
  "englishTranscript": string — the full dictation faithfully translated into clear clinical English (if it is already English, return it cleaned up). Always include this.
  "chiefComplaint": string — patient's presenting complaint in brief clinical wording, e.g. "Pain in lower right back tooth since 3 days".
  "diagnosis": string — clinical diagnosis, e.g. "Irreversible pulpitis wrt 46".
  "toothNumbers": string — tooth numbers in FDI notation, comma separated, e.g. "16, 26". Convert Universal/Palmer or spoken descriptions ("lower right first molar" = 46) to FDI.
  "procedure": string — short name of the procedure performed or planned, e.g. "Root Canal Treatment".
  "treatmentId": integer — id of the best-matching treatment from the clinic catalog, only if one clearly matches the procedure.
  "procedureNotes": string — progress note of this visit: findings, anaesthesia, steps, materials, working length, patient tolerance, instructions given. Concise clinical sentences.
  "prescription": string — medicines dictated, one per line: "Drug strength — dose — frequency — duration (instructions)".
  "followUpDate": string — next visit date as YYYY-MM-DD, resolved relative to the visit date (e.g. "after one week").
  "followUpTime": string — follow-up time as 24h HH:MM, only if stated.
  "status": "planned" | "in-progress" | "completed" — "completed" if finished this visit, "in-progress" if more sittings remain, "planned" if only advised.
}`;

const SYSTEM =
  "You are a dental clinical scribe for an Indian dental clinic. The dentist may dictate in ANY language (Hindi, Gujarati, Marathi, Tamil, Telugu, Bengali, Urdu, etc.) or a mix with English, " +
  "and the text comes from speech recognition so it may be in a native script, transliterated, or contain mis-hearings. " +
  "First translate the dictation into English internally, then fill the clinical entry. EVERY value you output must be in English (Latin script) — never output Hindi/Gujarati or any other script. " +
  "Correct obvious mis-hearings of dental terms and drug names (e.g. 'route canal' → 'root canal', 'amoxy cylinder' → 'Amoxicillin', 'टेंडर ऑन पर्कशन' → 'tender on percussion'). " +
  "Never invent findings, medicines, doses or teeth that were not said. Leave a field out when the dictation does not mention it.";

/** Pull the first JSON object out of the model's text reply. */
function parseJson(text: string): Record<string, unknown> | null {
  const cleaned = text.replace(/```(?:json)?/gi, "");
  const a = cleaned.indexOf("{");
  const b = cleaned.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try {
    const v = JSON.parse(cleaned.slice(a, b + 1));
    return v && typeof v === "object" ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const textOf = (msg: Anthropic.Message) =>
  msg.content.map((c) => (c.type === "text" ? c.text : "")).join("").trim();

/** Translate a short dictated phrase into English (used by the per-field mics). */
async function translate(anthropic: Anthropic, text: string) {
  const msg = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 1000,
    system:
      "You translate a dentist's dictated speech-recognition text (any language or a mix) into concise clinical English, fixing mis-heard dental terms and drug names. " +
      "Reply with ONLY the English text — no quotes, no explanations. If it is already English, return it cleaned up. Never add information that was not said.",
    messages: [{ role: "user", content: text }],
  });
  return textOf(msg);
}

/** Body: { transcript: string, visitDate?: string, existing?: Record<string,string> } → structured clinical entry fields. */
export async function POST(req: Request) {
  try {
    await requirePermission("emr", "view");
    const b = await req.json();
    const transcript = String(b.transcript ?? "").trim();
    if (transcript.length < 3) throw new HttpError(400, "Dictate something first");
    if (transcript.length > 20000) throw new HttpError(400, "Dictation is too long — please split it into smaller parts");
    const anthropic = new Anthropic();

    if (b.mode === "translate") {
      if (transcript.length > 4000) throw new HttpError(400, "Dictation is too long");
      return Response.json({ english: await translate(anthropic, transcript) });
    }

    const visitDate = /^\d{4}-\d{2}-\d{2}$/.test(String(b.visitDate ?? "")) ? String(b.visitDate) : new Date().toISOString().slice(0, 10);

    const catalog = await db.select({ id: treatments.id, name: treatments.name }).from(treatments);
    const existing = b.existing && typeof b.existing === "object" ? (b.existing as Record<string, unknown>) : {};
    const existingText = Object.entries(existing)
      .filter(([, v]) => typeof v === "string" && v.trim())
      .map(([k, v]) => `${k}: ${String(v).slice(0, 2000)}`)
      .join("\n");

    const msg = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 3000,
      system: SYSTEM,
      messages: [
        {
          role: "user",
          content:
            `Visit date: ${visitDate}\n\nClinic treatment catalog (id: name):\n${catalog.map((t) => `${t.id}: ${t.name}`).join("\n") || "(empty)"}\n\n` +
            (existingText ? `Fields already filled in the form (keep consistent, do not repeat them unless the dictation changes them):\n${existingText}\n\n` : "") +
            `Dictation:\n"""\n${transcript}\n"""\n\n` +
            `Reply with ONLY a JSON object (no markdown, no commentary) using these keys, all values in English:\n${FIELDS}`,
        },
      ],
    });

    const parsed = parseJson(textOf(msg));
    if (!parsed) throw new HttpError(502, "Scribe could not understand the dictation — please try again");
    const raw = parsed as ScribeResult;
    const out: ScribeResult = {};
    const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
    for (const k of ["chiefComplaint", "diagnosis", "toothNumbers", "procedure", "procedureNotes", "prescription", "englishTranscript"] as const) {
      const v = str(raw[k]);
      if (v) out[k] = v;
    }
    if (raw.treatmentId && catalog.some((t) => t.id === Number(raw.treatmentId))) out.treatmentId = Number(raw.treatmentId);
    if (str(raw.followUpDate) && /^\d{4}-\d{2}-\d{2}$/.test(raw.followUpDate!)) out.followUpDate = raw.followUpDate;
    if (str(raw.followUpTime) && /^\d{2}:\d{2}$/.test(raw.followUpTime!)) out.followUpTime = raw.followUpTime;
    if (raw.status && ["planned", "in-progress", "completed"].includes(raw.status)) out.status = raw.status;
    return Response.json(out);
  } catch (err) {
    return handleError(err);
  }
}
