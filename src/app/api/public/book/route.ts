import { and, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { appointments, notifications, patients, treatments } from "@/db/schema";
import { handleError } from "@/lib/auth";
import { genPatientCode } from "@/lib/clinic-id";
import { ensureSeed } from "@/lib/seed";
import { getAllSettings, isWebsiteEnabled } from "@/lib/settings";
import { sendWhatsApp } from "@/lib/notify";
import { doctorAppointmentText } from "@/lib/message-templates";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureSeed();
  const { clinic } = await getAllSettings();
  if (!isWebsiteEnabled(clinic)) return Response.json({ error: "Online booking is disabled for this clinic" }, { status: 404 });
  const list = await db.select().from(treatments).where(eq(treatments.isActive, true));
  return Response.json({ treatments: list });
}

export async function POST(req: Request) {
  try {
    await ensureSeed();
    const { clinic } = await getAllSettings();
    if (!isWebsiteEnabled(clinic)) return Response.json({ error: "Online booking is disabled for this clinic" }, { status: 404 });
    const b = await req.json();
    const name = String(b.name ?? "").trim();
    const phone = String(b.phone ?? "").trim();
    const date = String(b.date ?? "").trim();
    const time = String(b.time ?? "").trim();
    if (!name || !phone || !date || !time) return Response.json({ error: "Name, phone, date and time are required" }, { status: 400 });
    if (!/^\d{10,13}$/.test(phone.replace(/\D/g, ""))) return Response.json({ error: "Enter a valid phone number" }, { status: 400 });

    const email = b.email ? String(b.email).trim().toLowerCase() : null;
    // find or create patient
    const matchConds = [eq(patients.phone, phone)];
    if (email) matchConds.push(eq(patients.email, email));
    let [patient] = await db.select().from(patients).where(or(...matchConds));
    if (!patient) {
      const [first, ...rest] = name.split(" ");
      [patient] = await db
        .insert(patients)
        .values({ patientCode: genPatientCode(clinic), firstName: first, lastName: rest.join(" ") || null, phone, email, source: "online" })
        .returning();
    }

    const [clash] = await db
      .select()
      .from(appointments)
      .where(and(eq(appointments.date, date), eq(appointments.time, time), eq(appointments.status, "confirmed")));
    if (clash) return Response.json({ error: "That slot was just booked. Please choose another time." }, { status: 409 });

    const [appt] = await db
      .insert(appointments)
      .values({
        patientId: patient.id,
        patientName: name,
        phone,
        email,
        dentist: clinic.doctor,
        date,
        time,
        treatmentType: b.treatment ? String(b.treatment) : "Consultation",
        status: "pending",
        source: "online",
        notes: b.notes ? String(b.notes) : null,
        isRead: false,
      })
      .returning();

    const doctorPhone = (clinic.doctorWhatsapp || clinic.whatsapp || "").trim();
    if (doctorPhone) {
      const doctorMsg = doctorAppointmentText(
        {
          patientName: appt.patientName,
          phone: appt.phone,
          date: appt.date,
          time: appt.time,
          treatmentType: appt.treatmentType,
          status: appt.status,
          dentist: appt.dentist,
        },
        clinic,
      );
      const sent = await sendWhatsApp(doctorPhone, doctorMsg);
      await db.insert(notifications).values({
        patientId: null,
        channel: "whatsapp",
        type: "appointment-online-doctor",
        recipient: doctorPhone,
        subject: `New online booking: ${appt.patientName}`,
        message: doctorMsg,
        status: sent.status,
        link: "link" in sent ? sent.link : null,
        error: "error" in sent ? sent.error ?? null : null,
        sentBy: "Online Booking",
      });
    }

    return Response.json({ ok: true, appointment: appt, patientCode: patient.patientCode }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
