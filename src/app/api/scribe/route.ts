import Anthropic from "@anthropic-ai/sdk";
import { db } from "@/db";
import { treatments } from "@/db/schema";
import { HttpError, handleError, requirePermission } from "@/lib/auth";

export const dynamic = "force-dynamic";

const MODEL = "claude-sonnet-5-5";

type ScribeResult = {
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

const TOOL: Anthropic.Tool = {
  name: "fill_clinical_entry",
  description: "Fill the dental EMR clinical entry from the dentist's dictation. Leave a field out when the dictation does not mention it.",
  input_schema: {
    type: "object",
    properties: {
      chiefComplaint: { type: "string", description: "Patient's presenting complaint in brief clinical wording, e.g. 'Pain in lower right back tooth since 3 days'." },
      diagnosis: { type: "string", description: "Clinical diagnosis, e.g. 'Irreversible pulpitis wrt 46'." },
      toothNumbers: { type: "string", description: "Tooth numbers in FDI notation, comma separated, e.g. '16, 26'. Convert Universal/Palmer or spoken descriptions ('lower right first molar' = 46) to FDI." },
      procedure: { type: "string", description: "Short name of the procedure performed or planned, e.g. 'Root Canal Treatment'." },
      treatmentId: { type: "integer", description: "id of the best-matching treatment from the clinic catalog, only if one clearly matches the procedure." },
      procedureNotes: { type: "string", description: "Progress note of what was done this visit: findings, anaesthesia, steps, materials, working length, patient tolerance, instructions given. Concise clinical sentences or short lines." },
      prescription: { type: "string", description: "Medicines dictated, one per line: 'Drug strength — dose — frequency — duration (instructions)'. Omit if none dictated." },
      followUpDate: { type: "string", description: "Follow-up / next visit date as YYYY-MM-DD, resolved relative to the visit date (e.g. 'after one week')." },
      followUpTime: { type: "string", description: "Follow-up time as 24h HH:MM, only if stated." },
      status: { type: "string", enum: ["planned", "in-progress", "completed"], description: "'completed' if the procedure was finished this visit, 'in-progress' if more sittings remain, 'planned' if only advised." },
    },
  },
};

/** Body: { transcript: string, visitDate?: string, existing?: Record<string,string> } → structured clinical entry fields. */
export async function POST(req: Request) {
  try {
    await requirePermission("emr", "view");
    const b = await req.json();
    const transcript = String(b.transcript ?? "").trim();
    if (transcript.length < 3) throw new HttpError(400, "Dictate something first");
    if (transcript.length > 20000) throw new HttpError(400, "Dictation is too long — please split it into smaller parts");
    const visitDate = /^\d{4}-\d{2}-\d{2}$/.test(String(b.visitDate ?? "")) ? String(b.visitDate) : new Date().toISOString().slice(0, 10);

    const catalog = await db.select({ id: treatments.id, name: treatments.name }).from(treatments);
    const existing = b.existing && typeof b.existing === "object" ? (b.existing as Record<string, unknown>) : {};
    const existingText = Object.entries(existing)
      .filter(([, v]) => typeof v === "string" && v.trim())
      .map(([k, v]) => `${k}: ${String(v).slice(0, 2000)}`)
      .join("\n");

    const anthropic = new Anthropic();
    const msg = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 2000,
      system:
        "You are a dental clinical scribe for an Indian dental clinic. Convert the dentist's spoken dictation (which may mix English, Hindi or Gujarati, and contain speech-recognition errors) into a clean clinical entry written in English. " +
        "Correct obvious mis-hearings of dental terms and drug names (e.g. 'route canal' → 'root canal', 'amoxy cylinder' → 'Amoxicillin'). Never invent findings, medicines, doses or teeth that were not said. Always call the fill_clinical_entry tool.",
      tools: [TOOL],
      tool_choice: { type: "tool", name: TOOL.name },
      messages: [
        {
          role: "user",
          content:
            `Visit date: ${visitDate}\n\nClinic treatment catalog (id: name):\n${catalog.map((t) => `${t.id}: ${t.name}`).join("\n") || "(empty)"}\n\n` +
            (existingText ? `Fields already filled in the form (keep consistent, do not repeat them unless the dictation changes them):\n${existingText}\n\n` : "") +
            `Dictation:\n"""\n${transcript}\n"""`,
        },
      ],
    });

    const block = msg.content.find((c) => c.type === "tool_use");
    if (!block || block.type !== "tool_use") throw new HttpError(502, "Scribe could not understand the dictation — please try again");
    const raw = block.input as ScribeResult;
    const out: ScribeResult = {};
    const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
    for (const k of ["chiefComplaint", "diagnosis", "toothNumbers", "procedure", "procedureNotes", "prescription"] as const) {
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
