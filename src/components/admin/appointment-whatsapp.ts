import type { WhatsAppDispatchItem, WhatsAppDispatchModalState } from "@/components/admin/context";

export type AppointmentMessagePurpose = "scheduled" | "status" | "rescheduled" | "feedback";
export type WhatsAppTargetResult = {
  target: "patient" | "doctor";
  label?: string;
  recipient?: string | null;
  message?: string;
  status: string;
  link?: string | null;
  error?: string | null;
};
export type WhatsAppReservation = { patient: Window | null; doctor: Window | null };

export function reserveAppointmentWhatsApp(
  patientPhone: string | null | undefined,
  doctorPhone: string | null | undefined,
  purpose: AppointmentMessagePurpose,
): WhatsAppReservation {
  if (typeof window === "undefined") return { patient: null, doctor: null };
  const reserve = (phone: string | null | undefined) => (phone?.trim() ? window.open("about:blank", "_blank") : null);
  return {
    patient: reserve(patientPhone),
    doctor: purpose === "feedback" ? null : reserve(doctorPhone),
  };
}

export function deliverAppointmentWhatsApp(reservation: WhatsAppReservation, results: WhatsAppTargetResult[]) {
  let opened = 0;
  let sent = 0;
  let blocked = false;
  const items: WhatsAppDispatchItem[] = [];

  for (const result of results) {
    const win = result.target === "patient" ? reservation.patient : reservation.doctor;
    const label = result.label || (result.target === "doctor" ? "Doctor" : "Patient");
    if (result.status === "sent") {
      sent++;
      try { win?.close(); } catch {}
      items.push({ ...result, label, autoOpened: false });
      continue;
    }
    if (result.link) {
      let autoOpened = false;
      try {
        if (win && !win.closed) {
          win.location.href = result.link;
          opened++;
          autoOpened = true;
        } else {
          const popped = window.open(result.link, "_blank");
          if (popped) {
            opened++;
            autoOpened = true;
          } else {
            blocked = true;
          }
        }
      } catch {
        blocked = true;
      }
      items.push({ ...result, label, autoOpened });
      continue;
    }
    try { win?.close(); } catch {}
    items.push({ ...result, label, autoOpened: false });
  }
  return { opened, sent, blocked, items };
}

export function closeAppointmentWhatsApp(reservation: WhatsAppReservation) {
  try { reservation.patient?.close(); } catch {}
  try { reservation.doctor?.close(); } catch {}
}

export async function sendAppointmentWhatsApp(
  appointmentId: number,
  purpose: AppointmentMessagePurpose,
  reservation: WhatsAppReservation,
  notify: (message: string, kind?: "ok" | "err") => void,
  openModal?: (state: WhatsAppDispatchModalState) => void,
) {
  try {
    const { api } = await import("@/components/admin/context");
    const response = await api<{
      appointment?: { patientName: string; date: string; time: string; status: string };
      results: WhatsAppTargetResult[];
    }>("/api/appointments/whatsapp", {
      method: "POST",
      json: { appointmentId, purpose },
    });
    const result = deliverAppointmentWhatsApp(reservation, response.results);
    const hasManualOrIssue = result.items.some((i) => Boolean(i.link) || i.status === "skipped" || i.status === "failed");
    if (openModal && hasManualOrIssue) {
      const a = response.appointment;
      const titleMap: Record<AppointmentMessagePurpose, string> = {
        scheduled: "Appointment Scheduled — WhatsApp Notifications",
        status: "Status Updated — WhatsApp Notifications",
        rescheduled: "Appointment Rescheduled — WhatsApp Notifications",
        feedback: "Send Post-visit Feedback on WhatsApp",
      };
      openModal({
        title: titleMap[purpose],
        subtitle: a ? `${a.patientName} · ${a.date} at ${a.time} (${a.status})` : undefined,
        items: result.items,
      });
    }
    if (result.sent) notify(`WhatsApp sent automatically to ${result.sent} recipient(s)`);
    if (result.opened) notify(`WhatsApp draft${result.opened > 1 ? "s" : ""} opened — review and press Send`);
    if (result.blocked && !openModal) notify("Allow pop-ups to open WhatsApp, or use the appointment's WhatsApp button", "err");
    if (!result.sent && !result.opened && !result.blocked) notify("No WhatsApp number is saved for the patient or doctor", "err");
  } catch (e) {
    closeAppointmentWhatsApp(reservation);
    notify((e as Error).message || "Could not prepare WhatsApp messages", "err");
  }
}
