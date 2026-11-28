import { eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications, patients } from "@/db/schema";
import { handleError, requirePermission } from "@/lib/auth";
import { getAllSettings } from "@/lib/settings";
import { sendWhatsApp } from "@/lib/notify";
import { patientRegistrationText } from "@/lib/message-templates";

export const dynamic = "force-dynamic";

/** Prepare (and send, when WhatsApp Cloud API is configured) the patient registration welcome message. */
export async function POST(req: Request) {
  try {
    const user = await requirePermission("patients", "create");
    const body = await req.json();
    const patientId = Number(body.patientId);
    if (!patientId) return Response.json({ error: "Patient ID is required" }, { status: 400 });
    const [patient] = await db.select().from(patients).where(eq(patients.id, patientId));
    if (!patient) return Response.json({ error: "Patient not found" }, { status: 404 });

    const { clinic } = await getAllSettings();
    const message = patientRegistrationText(patient, clinic, new URL(req.url).origin);
    const label = [patient.firstName, patient.lastName].filter(Boolean).join(" ");
    const recipient = (patient.phone ?? "").trim();
    if (!recipient) {
      return Response.json({
        ok: false,
        patient: { id: patient.id, name: label, patientCode: patient.patientCode },
        results: [{ target: "patient", label, recipient: null, message, status: "skipped", link: null, error: "No mobile number saved for this patient" }],
      });
    }

    const sent = await sendWhatsApp(recipient, message);
    const link = "link" in sent ? sent.link : null;
    const error = "error" in sent ? sent.error ?? null : null;
    await db.insert(notifications).values({
      patientId: patient.id,
      channel: "whatsapp",
      type: "patient-registration",
      recipient,
      subject: "Welcome message",
      message,
      status: sent.status,
      link,
      error,
      sentBy: user.name,
    });
    return Response.json({
      ok: sent.status === "sent" || sent.status === "link",
      patient: { id: patient.id, name: label, patientCode: patient.patientCode },
      results: [{ target: "patient", label, recipient, message, status: sent.status, link, error }],
    });
  } catch (e) {
    return handleError(e);
  }
}
