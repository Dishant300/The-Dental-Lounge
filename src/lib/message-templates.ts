import type { ClinicInfo } from "@/lib/notify";
import { mapLink } from "@/lib/clinic-id";
import { indianWhatsAppNumber } from "@/lib/phone";

export type AppointmentMessageData = {
  patientName: string;
  phone?: string | null;
  date: string;
  time: string;
  treatmentType?: string | null;
  status: string;
  dentist?: string | null;
};

/* ------------------------------------------------------------------ */
/* Default templates                                                   */
/* ------------------------------------------------------------------ */

export const DEFAULT_PATIENT_MESSAGE = [
  "{{greeting}} {{first_name}}! 👋😊",
  "",
  "{{status_headline}}",
  "",
  "🗓️ *{{date}}* ({{day_hint}})",
  "⏰ *{{time}}*",
  "{{treatment_emoji}} {{treatment}}",
  "👩‍⚕️ {{doctor}}",
  "",
  "{{status_note}}",
  "",
  "📍 {{clinic_address}}",
  "📞 {{clinic_phone}}",
  "",
  "💡 _Smile tip:_ {{dental_tip}}",
  "",
  "With care,",
  "🦷✨ *{{clinic_name}}*",
].join("\n");

export const DEFAULT_DOCTOR_MESSAGE = [
  "{{status_emoji}} *Appointment {{status}}* — {{clinic_name}}",
  "━━━━━━━━━━━━━━━",
  "🙋 *{{patient_name}}*",
  "📱 {{patient_phone}}",
  "🗓️ {{date}} ({{day_hint}})",
  "⏰ {{time}}",
  "{{treatment_emoji}} {{treatment}}",
  "━━━━━━━━━━━━━━━",
  "💪 Have a great session, Doctor!",
].join("\n");

export const DEFAULT_FEEDBACK_MESSAGE = [
  "Hi {{first_name}}! 😁🦷",
  "",
  "Thank you for trusting *{{clinic_name}}* with your smile today 💙",
  "",
  "How was your visit? ⭐⭐⭐⭐⭐",
  "Your feedback takes just 30 seconds and helps us care better 🙏",
  "",
  "👉 {{feedback_link}}",
  "",
  "🪥 Keep brushing twice a day & flossing daily!",
  "Questions? Just reply here or call 📞 {{clinic_phone}}",
  "",
  "Keep smiling! ✨",
  "— {{doctor}} & Team",
].join("\n");

export const DEFAULT_REGISTRATION_MESSAGE = [
  "{{greeting}} {{first_name}}! 🎉😊",
  "",
  "🦷 *Welcome to the {{clinic_name}} family!* 💙",
  "We're delighted to have you with us.",
  "",
  "🪪 *Your Patient ID:* {{patient_code}}",
  "📅 Registered on: {{registration_date}}",
  "",
  "✨ *What you can do now*",
  "👉 Book your next visit: {{booking_link}}",
  "💬 Reply here anytime for appointments or questions",
  "📞 Call us: {{clinic_phone}}",
  "",
  "🕘 *Clinic Hours*",
  "{{clinic_hours}}",
  "",
  "📍 {{clinic_address}}",
  "",
  "💡 _Smile tip:_ {{dental_tip}}",
  "",
  "Keep smiling! 😁",
  "— {{doctor}} & Team 🦷✨",
].join("\n");

/** Older plain-text defaults. Settings still holding these are upgraded automatically. */
export const LEGACY_DEFAULT_MESSAGES = {
  patientAppointmentMessage:
    "Hello {{patient_name}}, your appointment at {{clinic_name}} is {{status}}.\nDate: {{date}}\nTime: {{time}}\nTreatment: {{treatment}}\nDentist: {{doctor}}\n{{clinic_address}}\nPhone: {{clinic_phone}}",
  doctorAppointmentMessage:
    "Appointment {{status}} at {{clinic_name}}\nPatient: {{patient_name}}\nMobile: {{patient_phone}}\nDate: {{date}} at {{time}}\nTreatment: {{treatment}}",
  feedbackMessage: "Hello {{patient_name}}, thank you for visiting {{clinic_name}}. We value your feedback: {{feedback_link}}",
} as const;

export function upgradeLegacyTemplates<T extends Partial<Record<keyof typeof LEGACY_DEFAULT_MESSAGES, string>>>(clinic: T): T {
  const next = { ...clinic };
  const defaults = {
    patientAppointmentMessage: DEFAULT_PATIENT_MESSAGE,
    doctorAppointmentMessage: DEFAULT_DOCTOR_MESSAGE,
    feedbackMessage: DEFAULT_FEEDBACK_MESSAGE,
  };
  (Object.keys(LEGACY_DEFAULT_MESSAGES) as (keyof typeof LEGACY_DEFAULT_MESSAGES)[]).forEach((k) => {
    const v = next[k];
    if (typeof v === "string" && v.trim() === LEGACY_DEFAULT_MESSAGES[k]) (next as Record<string, string>)[k] = defaults[k];
  });
  return next;
}

/* ------------------------------------------------------------------ */
/* Ready-made styles shown in Settings                                 */
/* ------------------------------------------------------------------ */

export type TemplatePreset = { id: string; name: string; emoji: string; description: string; template: string };
export type TemplateKind = "patientRegistrationMessage" | "patientAppointmentMessage" | "doctorAppointmentMessage" | "feedbackMessage";

export const TEMPLATE_PRESETS: Record<TemplateKind, TemplatePreset[]> = {
  patientRegistrationMessage: [
    { id: "smart", name: "Warm Welcome", emoji: "🎉", description: "Friendly welcome with patient ID, booking link and hours", template: DEFAULT_REGISTRATION_MESSAGE },
    {
      id: "card",
      name: "Smile Card",
      emoji: "🪪",
      description: "Looks like a membership card",
      template: [
        "🪪 *{{clinic_name}} · SMILE CARD* 🪪",
        "┏━━━━━━━━━━━━━━━┓",
        "  🙋 *{{patient_name}}*",
        "  🆔 ID: *{{patient_code}}*",
        "  📱 {{patient_phone}}",
        "  📅 Member since {{registration_date}}",
        "┗━━━━━━━━━━━━━━━┛",
        "",
        "🎉 Welcome aboard, {{first_name}}! Please save this number for appointment updates 📲",
        "",
        "📅 Book online ➜ {{booking_link}}",
        "📞 {{clinic_phone}}",
        "📍 {{clinic_address}}",
        "",
        "👩‍⚕️ {{doctor}}",
      ].join("\n"),
    },
    {
      id: "hinglish",
      name: "Desi Swagat",
      emoji: "🙏",
      description: "Warm Hinglish welcome",
      template: [
        "Namaste {{first_name}} ji! 🙏😊",
        "",
        "*{{clinic_name}}* parivaar mein aapka hardik swagat hai! 🎉💙",
        "",
        "🪪 Aapka Patient ID: *{{patient_code}}*",
        "Agli baar aate samay yeh ID batayein 🙂",
        "",
        "📅 Appointment ke liye: {{booking_link}}",
        "💬 Koi bhi sawaal ho toh isi number par message karein",
        "📞 {{clinic_phone}}",
        "",
        "🕘 Samay: {{clinic_hours}}",
        "📍 {{clinic_address}}",
        "",
        "Muskurate rahiye! 😁🦷",
        "— {{doctor}}",
      ].join("\n"),
    },
    {
      id: "minimal",
      name: "Crisp & Short",
      emoji: "⚡",
      description: "Short welcome note",
      template: "🎉 Welcome to *{{clinic_name}}*, {{first_name}}! Your Patient ID is *{{patient_code}}* 🪪\n📅 Book: {{booking_link}} · 📞 {{clinic_phone}} 😁🦷",
    },
  ],
  patientAppointmentMessage: [
    { id: "smart", name: "Smart & Friendly", emoji: "✨", description: "Adapts its headline and tips to the appointment status", template: DEFAULT_PATIENT_MESSAGE },
    {
      id: "ticket",
      name: "Smile Pass",
      emoji: "🎟️",
      description: "Looks like a boarding pass for the appointment",
      template: [
        "🎟️ *YOUR SMILE PASS* 🎟️",
        "┏━━━━━━━━━━━━━━━┓",
        "  {{status_emoji}} Status: *{{status}}*",
        "  🙋 {{patient_name}}",
        "  🗓️ {{date}}",
        "  ⏰ {{time}} · {{day_hint}}",
        "  {{treatment_emoji}} {{treatment}}",
        "  👩‍⚕️ {{doctor}}",
        "┗━━━━━━━━━━━━━━━┛",
        "",
        "{{status_note}}",
        "",
        "📍 {{clinic_address}}",
        "📞 {{clinic_phone}}",
        "🦷 *{{clinic_name}}*",
      ].join("\n"),
    },
    {
      id: "hinglish",
      name: "Desi Hinglish",
      emoji: "🙏",
      description: "Warm Hinglish tone patients love",
      template: [
        "Namaste {{first_name}} ji! 🙏😊",
        "",
        "{{status_headline}}",
        "",
        "📅 Tareekh: *{{date}}*",
        "⏰ Samay: *{{time}}* ({{day_hint}})",
        "{{treatment_emoji}} Treatment: {{treatment}}",
        "👩‍⚕️ Doctor: {{doctor}}",
        "",
        "Kripya 10 minute pehle pahunchein 🙂",
        "Koi sawaal ho toh isi number par reply karein 💬",
        "",
        "📍 {{clinic_address}}",
        "📞 {{clinic_phone}}",
        "",
        "Muskurate rahiye! 😁🦷",
        "*{{clinic_name}}*",
      ].join("\n"),
    },
    {
      id: "minimal",
      name: "Crisp & Short",
      emoji: "⚡",
      description: "Quick, to the point — perfect for regulars",
      template: "{{status_emoji}} Hi {{first_name}}, your {{treatment}} at *{{clinic_name}}* is *{{status}}* for {{day_hint}}, {{date}} at {{time}} ⏰\n📞 {{clinic_phone}} · See you! 😁",
    },
  ],
  doctorAppointmentMessage: [
    { id: "smart", name: "Dashboard Card", emoji: "📋", description: "Clean summary card with all details", template: DEFAULT_DOCTOR_MESSAGE },
    {
      id: "alert",
      name: "Quick Alert",
      emoji: "🔔",
      description: "One-glance notification",
      template: "🔔 {{status_emoji}} *{{status}}*: {{patient_name}} ({{patient_phone}}) — {{treatment_emoji}} {{treatment}} · {{day_hint}} {{date}}, {{time}}",
    },
    {
      id: "hinglish",
      name: "Hinglish Update",
      emoji: "🩺",
      description: "Casual update in Hinglish",
      template: "🩺 Doctor ji, naya update! {{status_emoji}}\n\n🙋 Patient: *{{patient_name}}*\n📱 {{patient_phone}}\n🗓️ {{date}} · ⏰ {{time}} ({{day_hint}})\n{{treatment_emoji}} {{treatment}}\nStatus: *{{status}}*",
    },
  ],
  feedbackMessage: [
    { id: "smart", name: "Heartfelt Thanks", emoji: "💙", description: "Grateful message with a review link", template: DEFAULT_FEEDBACK_MESSAGE },
    {
      id: "stars",
      name: "Rate Your Smile",
      emoji: "⭐",
      description: "Playful star-rating ask",
      template: [
        "🌟 {{first_name}}, how did we do today? 🌟",
        "",
        "😍 Loved it  →  ⭐⭐⭐⭐⭐",
        "🙂 Good      →  ⭐⭐⭐⭐",
        "😐 Okay      →  ⭐⭐⭐",
        "",
        "Tap to share your rating 👇",
        "{{feedback_link}}",
        "",
        "Every review helps another family find a gentle dentist 💙",
        "🦷 *{{clinic_name}}*",
      ].join("\n"),
    },
    {
      id: "hinglish",
      name: "Desi Dhanyavaad",
      emoji: "🙏",
      description: "Thank-you note in Hinglish",
      template: "Dhanyavaad {{first_name}} ji! 🙏😊\n\n*{{clinic_name}}* aane ke liye shukriya 💙\nAapka anubhav kaisa raha? Ek chhota sa review zaroor dein ⭐\n\n👉 {{feedback_link}}\n\nMuskurate rahiye! 😁🦷\n— {{doctor}}",
    },
  ],
};

export const REGISTRATION_PLACEHOLDERS: { key: string; label: string }[] = [
  { key: "greeting", label: "Good morning / afternoon / evening" },
  { key: "first_name", label: "Patient first name" },
  { key: "patient_name", label: "Patient full name" },
  { key: "patient_code", label: "Patient ID (e.g. PT-…)" },
  { key: "patient_phone", label: "Patient mobile" },
  { key: "registration_date", label: "Date of registration" },
  { key: "booking_link", label: "Online booking link" },
  { key: "doctor", label: "Dentist name" },
  { key: "dental_tip", label: "Rotating oral-care tip" },
  { key: "clinic_name", label: "Clinic name" },
  { key: "clinic_phone", label: "Clinic phone" },
  { key: "clinic_address", label: "Clinic address" },
  { key: "clinic_hours", label: "Working hours" },
  { key: "clinic_email", label: "Clinic email" },
  { key: "map_link", label: "Google Maps location link" },
];

export const TEMPLATE_PLACEHOLDERS: { key: string; label: string }[] = [
  { key: "greeting", label: "Good morning / afternoon / evening" },
  { key: "first_name", label: "Patient first name" },
  { key: "patient_name", label: "Patient full name" },
  { key: "status_headline", label: "Status-based headline with emoji" },
  { key: "status_note", label: "Status-based helpful note" },
  { key: "status_emoji", label: "✅ ⏳ ❌ … for the status" },
  { key: "status", label: "Status (CONFIRMED…)" },
  { key: "date", label: "Appointment date" },
  { key: "day_hint", label: "Today / Tomorrow / in 3 days" },
  { key: "time", label: "Appointment time" },
  { key: "treatment", label: "Treatment" },
  { key: "treatment_emoji", label: "Emoji matching the treatment" },
  { key: "doctor", label: "Dentist name" },
  { key: "dental_tip", label: "Rotating oral-care tip" },
  { key: "patient_phone", label: "Patient mobile" },
  { key: "clinic_name", label: "Clinic name" },
  { key: "clinic_phone", label: "Clinic phone" },
  { key: "clinic_address", label: "Clinic address" },
  { key: "map_link", label: "Google Maps location link" },
  { key: "feedback_link", label: "Feedback / review link" },
];

/* ------------------------------------------------------------------ */
/* Smart values                                                        */
/* ------------------------------------------------------------------ */

const STATUS_INFO: Record<string, { emoji: string; headline: string; note: string }> = {
  pending: {
    emoji: "⏳",
    headline: "📝 We've received your appointment request! ⏳",
    note: "Our team will confirm your slot shortly. Reply here if you'd like a different time 💬",
  },
  confirmed: {
    emoji: "✅",
    headline: "✅ Your appointment is *CONFIRMED*! 🎉",
    note: "🕙 Please arrive 10 minutes early and bring any previous dental reports 📄",
  },
  completed: {
    emoji: "🌟",
    headline: "🌟 Your visit is complete — great job taking care of your smile! 😁",
    note: "🧊 Follow the aftercare advice shared by your dentist. Call us if anything feels unusual.",
  },
  cancelled: {
    emoji: "❌",
    headline: "❌ Your appointment has been *cancelled*.",
    note: "🔁 No worries! Reply to this message or call us to book a new slot anytime.",
  },
  "no-show": {
    emoji: "😟",
    headline: "😟 We missed you at your appointment today!",
    note: "📅 Your smile still matters to us — reply here and we'll find a new time that suits you.",
  },
  rescheduled: {
    emoji: "🔄",
    headline: "🔄 Your appointment has been *rescheduled*.",
    note: "🕙 Please note the new date & time below and arrive 10 minutes early.",
  },
};

const TREATMENT_EMOJI: [RegExp, string][] = [
  [/root\s*canal|rct|endo/i, "🦷"],
  [/implant/i, "🔩"],
  [/brace|align|ortho|invisalign/i, "😁"],
  [/whiten|bleach|smile\s*design|cosmetic|veneer/i, "✨"],
  [/clean|scal|polish|hygien/i, "🪥"],
  [/kid|child|pedia/i, "🧸"],
  [/extract|wisdom|surgery/i, "🩹"],
  [/crown|bridge|cap/i, "👑"],
  [/laser/i, "🔦"],
  [/denture/i, "😬"],
  [/x-?ray|scan/i, "🩻"],
  [/filling|cavity/i, "🛠️"],
];

const DENTAL_TIPS = [
  "Brush for 2 full minutes, twice a day 🪥⏱️",
  "Floss daily — it cleans the 40% your brush can't reach 🧵",
  "Swap your toothbrush every 3 months 🔄",
  "Drink water after tea, coffee or sweets 💧",
  "Crunchy fruits like apples help clean teeth naturally 🍎",
  "Don't forget to gently brush your tongue too 👅",
  "A 6-monthly check-up keeps big problems away 🗓️",
  "Wait 30 minutes after eating something sour before brushing 🍋",
];

function appointmentDate(value: string) {
  const d = new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

function todayInIndia() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return new Date(`${parts}T00:00:00`);
}

function dayHint(value: string) {
  const d = new Date(`${value}T00:00:00`);
  if (Number.isNaN(d.getTime())) return value;
  const diff = Math.round((d.getTime() - todayInIndia().getTime()) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 1 && diff < 7) return `in ${diff} days`;
  if (diff >= 7 && diff < 14) return "next week";
  return d.toLocaleDateString("en-IN", { weekday: "long" });
}

function hourOf(time: string) {
  const m = time.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (!m) return null;
  let h = Number(m[1]);
  const ap = m[3]?.toLowerCase();
  if (ap === "pm" && h < 12) h += 12;
  if (ap === "am" && h === 12) h = 0;
  return h;
}

function greeting(time: string) {
  const h = hourOf(time);
  if (h === null) return "Hello";
  if (h < 12) return "Good morning ☀️";
  if (h < 17) return "Good afternoon 🌤️";
  return "Good evening 🌙";
}

function treatmentEmoji(treatment: string) {
  return TREATMENT_EMOJI.find(([re]) => re.test(treatment))?.[1] ?? "🦷";
}

function dentalTip(seed: string) {
  let n = 0;
  for (const c of seed) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return DENTAL_TIPS[n % DENTAL_TIPS.length];
}

function firstName(name: string) {
  const cleaned = name.trim().replace(/^(mr|mrs|ms|miss|dr|shri|smt)\.?\s+/i, "");
  return cleaned.split(/\s+/)[0] || name;
}

function smartValues(a: AppointmentMessageData, clinic: ClinicInfo, statusOverride?: string) {
  const statusKey = (statusOverride || a.status || "").toLowerCase();
  const info = STATUS_INFO[statusKey] ?? { emoji: "📌", headline: `📌 Your appointment is *${statusKey.replaceAll("-", " ").toUpperCase()}*`, note: "" };
  const treatment = a.treatmentType || "Consultation";
  return {
    patient_name: a.patientName,
    first_name: firstName(a.patientName),
    patient_phone: a.phone || "Not provided",
    clinic_name: clinic.name,
    status: a.status.replaceAll("-", " ").toUpperCase(),
    status_emoji: info.emoji,
    status_headline: info.headline,
    status_note: info.note,
    greeting: greeting(a.time),
    date: appointmentDate(a.date),
    day_hint: dayHint(a.date),
    time: a.time,
    treatment,
    treatment_emoji: treatmentEmoji(treatment),
    dental_tip: dentalTip(`${a.patientName}${a.date}`),
    doctor_degree: clinic.doctorDegree || "",
    doctor_title: clinic.doctorTitle || "",
    clinic_address: clinic.address,
    clinic_phone: clinic.phone,
    clinic_email: clinic.email,
    clinic_hours: clinic.hours,
    map_link: mapLink(clinic),
    feedback_link: clinic.feedbackUrl || "",
  };
}

export function renderClinicMessage(template: string, values: Record<string, string>) {
  return template
    .replace(/{{\s*([a-z_]+)\s*}}/gi, (_match, key: string) => values[key.toLowerCase()] ?? "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function patientAppointmentText(a: AppointmentMessageData, clinic: ClinicInfo, statusOverride?: string) {
  const template = clinic.patientAppointmentMessage || DEFAULT_PATIENT_MESSAGE;
  return renderClinicMessage(template, {
    ...smartValues(a, clinic, statusOverride),
    doctor: `${a.dentist || clinic.doctor}${clinic.doctorDegree ? ` · ${clinic.doctorDegree}` : ""}`,
  });
}

export function doctorAppointmentText(a: AppointmentMessageData, clinic: ClinicInfo, statusOverride?: string) {
  const template = clinic.doctorAppointmentMessage || DEFAULT_DOCTOR_MESSAGE;
  return renderClinicMessage(template, { ...smartValues(a, clinic, statusOverride), doctor: clinic.doctor });
}

export function appointmentFeedbackText(a: AppointmentMessageData, clinic: ClinicInfo) {
  const template = clinic.feedbackMessage || DEFAULT_FEEDBACK_MESSAGE;
  return renderClinicMessage(template, { ...smartValues(a, clinic, "completed"), doctor: clinic.doctor });
}

export type PatientMessageData = {
  firstName: string;
  lastName?: string | null;
  patientCode?: string | null;
  phone?: string | null;
  createdAt?: string | Date | null;
};

function greetingNow() {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hour12: false }).format(new Date()));
  if (h < 12) return "Good morning ☀️";
  if (h < 17) return "Good afternoon 🌤️";
  return "Good evening 🌙";
}

/** Online booking link, or the clinic's WhatsApp chat when the public website is switched off. */
export function clinicBookingLink(clinic: ClinicInfo, origin: string) {
  if (clinic.websiteMode === "panel-only") {
    const digits = indianWhatsAppNumber(clinic.whatsapp);
    return digits ? `https://wa.me/${digits}` : clinic.phone;
  }
  return `${origin.replace(/\/$/, "")}/book`;
}

export function patientRegistrationText(p: PatientMessageData, clinic: ClinicInfo, origin: string) {
  const template = clinic.patientRegistrationMessage || DEFAULT_REGISTRATION_MESSAGE;
  const fullName = [p.firstName, p.lastName].filter(Boolean).join(" ").trim();
  const created = p.createdAt ? new Date(p.createdAt) : new Date();
  return renderClinicMessage(template, {
    greeting: greetingNow(),
    first_name: firstName(p.firstName || fullName),
    patient_name: fullName,
    patient_code: p.patientCode || "—",
    patient_phone: p.phone || "Not provided",
    registration_date: (Number.isNaN(created.getTime()) ? new Date() : created).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }),
    booking_link: clinicBookingLink(clinic, origin),
    doctor: `${clinic.doctor}${clinic.doctorDegree ? ` · ${clinic.doctorDegree}` : ""}`,
    dental_tip: dentalTip(`${fullName}${p.patientCode ?? ""}`),
    clinic_name: clinic.name,
    clinic_phone: clinic.phone,
    clinic_address: clinic.address,
    clinic_hours: clinic.hours,
    clinic_email: clinic.email,
    map_link: mapLink(clinic),
  });
}

export const SAMPLE_PATIENT: PatientMessageData = {
  firstName: "Priya",
  lastName: "Sharma",
  patientCode: "PT-24A7K9",
  phone: "+91 98765 00000",
};

export const SAMPLE_APPOINTMENT: AppointmentMessageData = {
  patientName: "Priya Sharma",
  phone: "+91 98765 00000",
  date: "",
  time: "10:30 AM",
  treatmentType: "Root Canal Treatment",
  status: "confirmed",
  dentist: null,
};
