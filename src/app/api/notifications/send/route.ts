import { eq } from "drizzle-orm";
import { db } from "@/db";
import { appointments, invoices, notifications, patients } from "@/db/schema";
import { handleError, requirePermission } from "@/lib/auth";
import { appointmentMessage, invoiceHtml, invoiceMessage, sendEmail, sendWhatsApp, type ClinicInfo } from "@/lib/notify";
import { getAllSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

/**
 * Body: { channel: "email"|"whatsapp", type: "appointment"|"invoice"|"custom", id?: number, patientId?: number, recipient?: string, subject?: string, message?: string }
 */
export async function POST(req: Request) {
  try {
    const user = await requirePermission("notifications", "create");
    const b = await req.json();
    const { clinic } = (await getAllSettings()) as { clinic: ClinicInfo };
    const channel = b.channel === "email" ? "email" : "whatsapp";
    let message: string = b.message ?? "";
    let subject: string = b.subject ?? "";
    let recipient: string = b.recipient ?? "";
    let patientId: number | null = b.patientId ? Number(b.patientId) : null;

    if (b.type === "appointment" && b.id) {
      const [a] = await db.select().from(appointments).where(eq(appointments.id, Number(b.id)));
      if (!a) return Response.json({ error: "Appointment not found" }, { status: 404 });
      message = message || appointmentMessage(a, clinic);
      subject = subject || `Appointment ${a.status === "confirmed" ? "Confirmation" : "Update"} – ${clinic.name}`;
      recipient = recipient || (channel === "email" ? a.email ?? "" : a.phone ?? "");
      patientId = a.patientId ?? null;
    } else if (b.type === "invoice" && b.id) {
      const [inv] = await db.select().from(invoices).where(eq(invoices.id, Number(b.id)));
      if (!inv) return Response.json({ error: "Invoice not found" }, { status: 404 });
      const [p] = await db.select().from(patients).where(eq(patients.id, inv.patientId));
      const pname = p ? `${p.firstName} ${p.lastName ?? ""}`.trim() : "Patient";
      message = message || invoiceMessage(inv, pname, clinic);
      subject = subject || `Invoice ${inv.invoiceNo} – ${clinic.name}`;
      recipient = recipient || (channel === "email" ? p?.email ?? "" : p?.phone ?? "");
      patientId = inv.patientId;
    } else if (patientId && !recipient) {
      const [p] = await db.select().from(patients).where(eq(patients.id, patientId));
      recipient = channel === "email" ? p?.email ?? "" : p?.phone ?? "";
    }

    if (b.preview) {
      return Response.json({ preview: true, subject, message, recipient });
    }
    if (!recipient) return Response.json({ error: `Patient has no ${channel === "email" ? "email address" : "phone number"} on file` }, { status: 400 });
    if (!message) return Response.json({ error: "Message is empty" }, { status: 400 });

    let status = "queued";
    let link: string | null = null;
    let error: string | null = null;
    if (channel === "email") {
      const r = await sendEmail({ to: recipient, subject: subject || clinic.name, text: message, html: invoiceHtml(message, clinic) });
      status = r.status;
      error = r.error ?? null;
      if (status === "simulated") link = `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
    } else {
      const r = await sendWhatsApp(recipient, message);
      status = r.status;
      link = r.link;
      error = "error" in r ? r.error ?? null : null;
    }

    const [log] = await db
      .insert(notifications)
      .values({ patientId, channel, type: b.type ?? "custom", recipient, subject: subject || null, message, status, link, error, sentBy: user.name })
      .returning();
    return Response.json({ ok: status !== "failed", status, link, error, notification: log });
  } catch (e) {
    return handleError(e);
  }
}
