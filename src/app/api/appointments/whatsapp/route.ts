import { eq } from "drizzle-orm";
import { db } from "@/db";
import { appointments, notifications } from "@/db/schema";
import { handleError, requirePermission } from "@/lib/auth";
import { getAllSettings } from "@/lib/settings";
import { sendWhatsApp } from "@/lib/notify";
import { appointmentFeedbackText, doctorAppointmentText, patientAppointmentText } from "@/lib/message-templates";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const requested = String(body.purpose ?? "status");
    const purpose = (["scheduled", "status", "rescheduled", "feedback"].includes(requested) ? requested : "status") as "scheduled" | "status" | "rescheduled" | "feedback";
    const user = await requirePermission("appointments", purpose === "scheduled" ? "create" : "edit");
    const appointmentId = Number(body.appointmentId);
    if (!appointmentId) return Response.json({ error: "Appointment ID is required" }, { status: 400 });
    const [appointment] = await db.select().from(appointments).where(eq(appointments.id, appointmentId));
    if (!appointment) return Response.json({ error: "Appointment not found" }, { status: 404 });

    const { clinic } = await getAllSettings();
    const data = {
      patientName: appointment.patientName,
      phone: appointment.phone,
      date: appointment.date,
      time: appointment.time,
      treatmentType: appointment.treatmentType,
      status: appointment.status,
      dentist: appointment.dentist,
    };
    const targets = purpose === "feedback"
      ? [{ target: "patient" as const, recipient: appointment.phone ?? "", message: appointmentFeedbackText(data, clinic) }]
      : [
          { target: "patient" as const, recipient: appointment.phone ?? "", message: patientAppointmentText(data, clinic, purpose === "rescheduled" ? "rescheduled" : undefined) },
          { target: "doctor" as const, recipient: clinic.doctorWhatsapp || clinic.whatsapp || "", message: doctorAppointmentText(data, clinic, purpose === "rescheduled" ? "rescheduled" : undefined) },
        ];

    const results = [];
    for (const item of targets) {
      if (!item.recipient.trim()) {
        results.push({
          target: item.target,
          label: item.target === "doctor" ? clinic.doctor : appointment.patientName,
          recipient: null,
          message: item.message,
          status: "skipped",
          link: null,
          error: "No WhatsApp number is configured",
        });
        continue;
      }
      const sent = await sendWhatsApp(item.recipient, item.message);
      const link = "link" in sent ? sent.link : null;
      const error = "error" in sent ? sent.error ?? null : null;
      await db.insert(notifications).values({
        patientId: item.target === "patient" ? appointment.patientId : null,
        channel: "whatsapp",
        type: purpose === "feedback" ? "feedback" : `appointment-${purpose}`,
        recipient: item.recipient,
        subject: item.target === "doctor" ? `Appointment ${purpose}: ${appointment.patientName}` : null,
        message: item.message,
        status: sent.status,
        link,
        error,
        sentBy: user.name,
      });
      results.push({
        target: item.target,
        label: item.target === "doctor" ? clinic.doctor : appointment.patientName,
        recipient: item.recipient,
        message: item.message,
        status: sent.status,
        link,
        error,
      });
    }
    return Response.json({
      ok: results.some((r) => r.status === "sent" || r.status === "link"),
      purpose,
      appointment: { id: appointment.id, patientName: appointment.patientName, date: appointment.date, time: appointment.time, status: appointment.status },
      results,
    });
  } catch (e) {
    return handleError(e);
  }
}
