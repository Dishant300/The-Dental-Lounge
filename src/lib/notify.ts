import nodemailer from "nodemailer";
import { formatINR } from "@/lib/utils";
import type { InvoiceItem } from "@/db/schema";
import { DEFAULT_DOCTOR_MESSAGE, DEFAULT_FEEDBACK_MESSAGE, DEFAULT_PATIENT_MESSAGE, DEFAULT_REGISTRATION_MESSAGE, patientAppointmentText } from "@/lib/message-templates";

export type ClinicInfo = {
  name: string;
  tagline: string;
  doctor: string;
  doctorDegree: string;
  doctorTitle: string;
  doctorBio: string;
  doctorSpecialties: string;
  doctorWhatsapp: string;
  patientRegistrationMessage: string;
  /** Open / send the welcome WhatsApp automatically when a patient is registered in the panel */
  sendRegistrationMessage: boolean;
  patientAppointmentMessage: string;
  doctorAppointmentMessage: string;
  feedbackMessage: string;
  /** WhatsApp birthday wish sent from the dashboard. Empty = the default birthday template. */
  birthdayMessage?: string;
  feedbackUrl: string;
  websiteMode: "website-panel" | "panel-only" | "website-only";
  websiteDesign: "vibrant" | "serene" | "editorial";
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  hours: string;
  gstin?: string;
  /** Prefix for generated patient IDs. Empty = short form of the clinic name. */
  idPrefix?: string;
  /** Google Maps link (share link, place URL or embed code) shown on the website. */
  mapUrl?: string;
  /** Google Place ID used to load live Google reviews (optional — found by name + address when empty). */
  googlePlaceId?: string;
};

export const DEFAULT_CLINIC: ClinicInfo = {
  name: "Shree Arihant Dental Clinic",
  tagline: "Better Care. Healthier Smile. Brighter You.",
  doctor: "Dr. Shreni Jain Namdev",
  doctorDegree: "BDS, MDS",
  doctorTitle: "Chief Dental Surgeon & Founder",
  doctorBio: "Dr. Shreni believes every patient deserves a comfortable, judgement-free dental experience. Care is personalised, clear and centred around your smile.",
  doctorSpecialties: "Painless Root Canal Specialist\nSmile Design & Cosmetic Dentistry\nDental Implants & Crowns\nKids-friendly Dentistry\nInvisible Aligners & Braces\nLaser Dentistry",
  doctorWhatsapp: "919876543210",
  patientRegistrationMessage: DEFAULT_REGISTRATION_MESSAGE,
  sendRegistrationMessage: true,
  patientAppointmentMessage: DEFAULT_PATIENT_MESSAGE,
  doctorAppointmentMessage: DEFAULT_DOCTOR_MESSAGE,
  feedbackMessage: DEFAULT_FEEDBACK_MESSAGE,
  birthdayMessage: "",
  feedbackUrl: "",
  websiteMode: "website-panel",
  websiteDesign: "vibrant",
  phone: "+91 98765 43210",
  whatsapp: "919876543210",
  email: "care@shreearihantdental.in",
  address: "Shree Arihant Dental Clinic, Main Road, Indore, Madhya Pradesh",
  hours: "Mon – Sat: 10:00 AM – 2:00 PM, 5:00 PM – 9:00 PM | Sun: By appointment",
  gstin: "",
  idPrefix: "",
  mapUrl: "",
  googlePlaceId: "",
};

export function emailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}
export function whatsappApiConfigured() {
  return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

export async function sendEmail(opts: { to: string; subject: string; text: string; html?: string }) {
  if (!emailConfigured()) {
    return { status: "simulated" as const, error: "SMTP not configured (set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM)" };
  }
  try {
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT || 587) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    await transport.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: opts.to,
      subject: opts.subject,
      text: opts.text,
      html: opts.html ?? `<pre style="font-family:Inter,Arial,sans-serif;white-space:pre-wrap">${opts.text}</pre>`,
    });
    return { status: "sent" as const };
  } catch (e) {
    return { status: "failed" as const, error: e instanceof Error ? e.message : "Email failed" };
  }
}

export function normalizePhone(phone: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 10) digits = "91" + digits;
  return digits;
}

export function whatsappLink(phone: string, message: string) {
  // Use api.whatsapp.com directly: the wa.me redirect corrupts emoji (shows them as "�").
  return `https://api.whatsapp.com/send?phone=${normalizePhone(phone)}&text=${encodeURIComponent(message)}`;
}

export async function sendWhatsApp(phone: string, message: string, imageUrl?: string) {
  const link = whatsappLink(phone, message);
  if (!whatsappApiConfigured()) return { status: "link" as const, link };
  try {
    const payload = imageUrl
      ? {
          messaging_product: "whatsapp",
          to: normalizePhone(phone),
          type: "image",
          image: { link: imageUrl, caption: message },
        }
      : {
          messaging_product: "whatsapp",
          to: normalizePhone(phone),
          type: "text",
          text: { body: message },
        };
    const res = await fetch(`https://graph.facebook.com/v19.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return { status: "failed" as const, link, error: await res.text() };
    return { status: "sent" as const, link };
  } catch (e) {
    return { status: "failed" as const, link, error: e instanceof Error ? e.message : "WhatsApp failed" };
  }
}

export function appointmentMessage(
  a: { patientName: string; phone?: string | null; date: string; time: string; treatmentType?: string | null; status: string; dentist?: string | null },
  clinic: ClinicInfo,
) {
  return patientAppointmentText(a, clinic);
}

export function invoiceMessage(
  inv: { invoiceNo: string | null; date: string; items: InvoiceItem[]; subtotal: number; discount: number; tax: number; total: number; paid: number; status: string },
  patientName: string,
  clinic: ClinicInfo,
) {
  const lines = inv.items.map((i) => `  • ${i.description} × ${i.qty} = ${formatINR(i.amount)}`).join("\n");
  const due = Math.max(0, inv.total - inv.paid);
  return (
    `Dear ${patientName},\n\nThank you for visiting ${clinic.name}.\n\n` +
    `🧾 Invoice: ${inv.invoiceNo}\n📅 Date: ${inv.date}\n\n${lines}\n\n` +
    `Subtotal: ${formatINR(inv.subtotal)}\nDiscount: ${formatINR(inv.discount)}\nTax: ${formatINR(inv.tax)}\n` +
    `TOTAL: ${formatINR(inv.total)}\nPaid: ${formatINR(inv.paid)}\nBalance Due: ${formatINR(due)}\nStatus: ${inv.status.toUpperCase()}\n\n` +
    `${clinic.doctor}${clinic.doctorDegree ? ` · ${clinic.doctorDegree}` : ""}${clinic.doctorTitle ? `\n${clinic.doctorTitle}` : ""}\n${clinic.address}\n📞 ${clinic.phone}\n\n${clinic.tagline}`
  );
}

export function invoiceHtml(text: string, clinic: ClinicInfo) {
  return `<div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:auto;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden">
  <div style="background:linear-gradient(135deg,#0fb5b1,#154f9c);color:#fff;padding:24px"><h2 style="margin:0">${clinic.name}</h2><p style="margin:4px 0 0;opacity:.9">${clinic.tagline}</p></div>
  <pre style="padding:24px;white-space:pre-wrap;font-family:inherit;color:#0f172a;line-height:1.6">${text}</pre></div>`;
}
