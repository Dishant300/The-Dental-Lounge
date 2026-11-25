import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { appointments, patients, treatmentRecords } from "@/db/schema";
import type { Row } from "@/lib/resources";

const TIME_SLOTS = ["10:00", "10:30", "11:00", "11:30", "12:00", "12:30", "13:00", "17:00", "17:30", "18:00", "18:30", "19:00", "19:30", "20:00", "20:30"];

/**
 * Whenever an EMR record has a follow-up date, create or update its linked clinic
 * appointment. Clearing the follow-up date cancels the auto-created appointment.
 */
export async function syncFollowUpAppointment(record: Row, previous?: Row | null) {
  const recordId = Number(record.id);
  if (!recordId) return null;

  const existingId = Number(record.followUpAppointmentId ?? previous?.followUpAppointmentId ?? 0) || null;
  const followUpDate = record.followUpDate ? String(record.followUpDate).slice(0, 10) : null;
  const marker = `Auto-scheduled follow-up for clinical record #${recordId}`;

  if (!followUpDate) {
    if (existingId) {
      await db.update(appointments)
        .set({ status: "cancelled", notes: `${marker} — cancelled because the follow-up date was removed` })
        .where(and(eq(appointments.id, existingId), ne(appointments.status, "completed")));
      await db.update(treatmentRecords).set({ followUpAppointmentId: null }).where(eq(treatmentRecords.id, recordId));
    }
    return null;
  }

  const patientId = Number(record.patientId);
  const [patient] = await db.select().from(patients).where(eq(patients.id, patientId));
  if (!patient) return null;

  const linked = existingId
    ? (await db.select().from(appointments).where(eq(appointments.id, existingId)))[0]
    : undefined;
  // The newly saved clinical record's chosen follow-up time wins; otherwise retain
  // the linked appointment time, then fall back to the 10:00 AM default.
  const baseTime = String(record.followUpTime || previous?.followUpTime || linked?.time || "10:00");
  let time = baseTime;

  // Avoid a time collision: exclude this linked appointment, then choose the next free slot.
  const occupiedWhere = [eq(appointments.date, followUpDate), sql`${appointments.status} not in ('cancelled','no-show')`];
  if (linked) occupiedWhere.push(ne(appointments.id, linked.id));
  const occupied = await db.select({ time: appointments.time }).from(appointments).where(and(...occupiedWhere));
  const taken = new Set(occupied.map((a) => a.time));
  if (taken.has(time)) {
    const start = Math.max(0, TIME_SLOTS.indexOf(time));
    time = TIME_SLOTS.slice(start).find((slot) => !taken.has(slot)) ?? TIME_SLOTS.find((slot) => !taken.has(slot)) ?? baseTime;
  }

  const values = {
    patientId,
    patientName: `${patient.firstName} ${patient.lastName ?? ""}`.trim(),
    phone: patient.phone,
    email: patient.email,
    dentist: record.dentist ? String(record.dentist) : null,
    date: followUpDate,
    time,
    treatmentType: `Follow-up: ${String(record.treatmentName || "Dental review")}`,
    status: "pending",
    source: "follow-up",
    notes: marker,
    isRead: true,
  };

  let appointmentId = linked?.id ?? null;
  if (linked) {
    await db.update(appointments).set(values).where(eq(appointments.id, linked.id));
  } else {
    const [created] = await db.insert(appointments).values(values).returning();
    appointmentId = created.id;
    await db.update(treatmentRecords).set({ followUpAppointmentId: appointmentId }).where(eq(treatmentRecords.id, recordId));
  }
  return { id: appointmentId, date: followUpDate, time };
}
