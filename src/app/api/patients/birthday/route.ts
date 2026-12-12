import { eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications, patients } from "@/db/schema";
import { handleError, requirePermission } from "@/lib/auth";
import { getAllSettings } from "@/lib/settings";
import { sendWhatsApp, whatsappApiConfigured } from "@/lib/notify";
import { birthdayText, birthdayWindow } from "@/lib/birthday";

export const dynamic = "force-dynamic";

/**
 * Sends (WhatsApp Cloud API) or prepares (click-to-chat link) a birthday wish for a patient.
 * Body: { patientId: number, message?: string, logOnly?: boolean }
 * `logOnly` records a wish the user already shared from their phone (card + message) without sending again.
 * With the Cloud API configured, the clinic logo is attached as an image with the wish as its caption.
 */
export async function POST(req: Request) {
  try {
    const user = await requirePermission("dashboard", "view");
    const body = await req.json();
    const patientId = Number(body.patientId);
    if (!patientId) return Response.json({ error: "Patient ID is required" }, { status: 400 });
    const [patient] = await db.select().from(patients).where(eq(patients.id, patientId));
    if (!patient) return Response.json({ error: "Patient not found" }, { status: 404 });

    const { clinic } = await getAllSettings();
    const md = patient.dob ? String(patient.dob).slice(5, 10) : "";
    const w = birthdayWindow().find((x) => x.md === md);
    const born = patient.dob ? Number(String(patient.dob).slice(0, 4)) : 0;
    const date = w?.date ?? new Date().toISOString().slice(0, 10);
    const turning = born ? Number(date.slice(0, 4)) - born : null;
    const custom = typeof body.message === "string" ? body.message.trim() : "";
    const message =
      custom ||
      birthdayText(
        { firstName: patient.firstName, lastName: patient.lastName, dob: patient.dob, date, daysAway: w?.daysAway ?? 0, turning: turning && turning > 0 && turning < 130 ? turning : null },
        clinic,
      );

    const label = [patient.firstName, patient.lastName].filter(Boolean).join(" ");
    const recipient = (patient.phone ?? "").trim();
    if (!recipient) {
      return Response.json({
        ok: false,
        results: [{ target: "patient", label, recipient: null, message, status: "skipped", link: null, error: "No mobile number saved for this patient" }],
      });
    }

    if (body.logOnly) {
      await db.insert(notifications).values({
        patientId: patient.id, channel: "whatsapp", type: "birthday", recipient, subject: "Birthday wish (card shared)", message, status: "shared", sentBy: user.name,
      });
      return Response.json({ ok: true });
    }

    const imageUrl = whatsappApiConfigured() ? `${new URL(req.url).origin}/api/logo` : undefined;
    const sent = await sendWhatsApp(recipient, message, imageUrl);
    const link = "link" in sent ? sent.link : null;
    const error = "error" in sent ? sent.error ?? null : null;
    await db.insert(notifications).values({
      patientId: patient.id,
      channel: "whatsapp",
      type: "birthday",
      recipient,
      subject: "Birthday wish",
      message,
      status: sent.status,
      link,
      error,
      sentBy: user.name,
    });
    return Response.json({
      ok: sent.status === "sent" || sent.status === "link",
      results: [{ target: "patient", label, recipient, message, status: sent.status, link, error }],
    });
  } catch (e) {
    return handleError(e);
  }
}
