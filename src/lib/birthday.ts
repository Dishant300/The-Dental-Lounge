import type { ClinicInfo } from "@/lib/notify";
import { renderClinicMessage } from "@/lib/message-templates";

/** How many days ahead (including today) the dashboard looks for patient birthdays. */
export const BIRTHDAY_WINDOW_DAYS = 5;

export type BirthdayPreset = { id: string; name: string; emoji: string; template: string };

export const BIRTHDAY_PRESETS: BirthdayPreset[] = [
  {
    id: "smile-celebration",
    name: "Smile Celebration",
    emoji: "🎉",
    template: [
      "🎉🎂 *Happy Birthday, {{first_name}}!* 🎂🎉",
      "",
      "{{day_line}}",
      "Today the whole team at *{{clinic_name}}* is celebrating the brightest smile in town — *yours!* 😁✨",
      "",
      "🎈 May your year ahead be filled with:",
      "   😊 endless reasons to smile",
      "   💪 great health & happiness",
      "   🍰 cake without any toothache!",
      "",
      "🎁 *Your birthday gift:* a complimentary dental check-up this month. Just reply *BIRTHDAY* to book 💙",
      "",
      "Warm wishes,",
      "*{{doctor}}*",
      "🦷 {{clinic_name}}",
      "📞 {{clinic_phone}}",
    ].join("\n"),
  },
  {
    id: "sweet-tooth",
    name: "Sweet Tooth Pass",
    emoji: "🍰",
    template: [
      "🍰 *Official Sweet Tooth Pass* 🍰",
      "Issued to: *{{patient_name}}*",
      "Valid on: *{{birthday_date}}* 🎂",
      "",
      "Dear {{first_name}}, your dentist hereby officially permits you to enjoy *extra cake, chocolates & mithai* on your special day! 😄🍫",
      "",
      "📝 _Terms & conditions:_ brush twice, floss once and keep smiling all year long 🪥✨",
      "",
      "Wishing you a magical {{turning_text}}birthday filled with love and laughter! 🎈",
      "",
      "With love,",
      "*{{doctor}}* & Team",
      "🦷 *{{clinic_name}}*",
    ].join("\n"),
  },
  {
    id: "royal-wishes",
    name: "Royal Wishes",
    emoji: "👑",
    template: [
      "👑✨ *Many Happy Returns of the Day, {{first_name}}!* ✨👑",
      "",
      "On your special day, we wish you a year as radiant as your smile 🌟",
      "May every moment bring you good health, success and joy. 🙏",
      "",
      "Thank you for trusting *{{clinic_name}}* with your smile — it's truly our privilege to care for you. 💙",
      "",
      "🎂 Have a wonderful celebration!",
      "",
      "Respectfully,",
      "*{{doctor}}*",
      "{{clinic_name}} · 📞 {{clinic_phone}}",
    ].join("\n"),
  },
  {
    id: "desi-dhamaka",
    name: "Desi Dhamaka",
    emoji: "🪔",
    template: [
      "🎊 *Janamdin ki dher saari shubhkamnayein, {{first_name}} ji!* 🎊",
      "",
      "Aapki muskaan hamesha aise hi chamakti rahe 😁✨",
      "Bhagwan aapko lambi umar, achchi sehat aur dher saari khushiyan de 🙏💐",
      "",
      "🍬 Mithai zaroor khaiye — bas raat ko brush karna mat bhooliye! 🪥😉",
      "",
      "Dil se shubhkamnayein,",
      "*{{doctor}}* & Team",
      "🦷 *{{clinic_name}}*",
      "📞 {{clinic_phone}}",
    ].join("\n"),
  },
  {
    id: "kids-party",
    name: "Little Star (Kids)",
    emoji: "🦸",
    template: [
      "🦸‍♂️🎂 *Happy Birthday, Super {{first_name}}!* 🎂🦸‍♀️",
      "",
      "Guess who's {{turning_short}}today? A real *Smile Superhero!* 🌟",
      "",
      "🎈 Your superpowers this year:",
      "   🪥 Brushing like a champion",
      "   🍎 Choosing crunchy fruits",
      "   😁 Smiling super bright",
      "",
      "Have the most amazing party ever! 🥳🎁",
      "",
      "High-fives from",
      "*{{doctor}}* & the {{clinic_name}} team 🦷💙",
    ].join("\n"),
  },
];

export const DEFAULT_BIRTHDAY_MESSAGE = BIRTHDAY_PRESETS[0].template;

export const BIRTHDAY_PLACEHOLDERS: { key: string; label: string }[] = [
  { key: "first_name", label: "First name" },
  { key: "patient_name", label: "Full name" },
  { key: "birthday_date", label: "Birthday date" },
  { key: "day_line", label: "Today / tomorrow line" },
  { key: "turning_text", label: "e.g. \"30th \"" },
  { key: "doctor", label: "Doctor name" },
  { key: "clinic_name", label: "Clinic name" },
  { key: "clinic_phone", label: "Clinic phone" },
  { key: "clinic_address", label: "Clinic address" },
];

export type BirthdayPatient = {
  firstName: string;
  lastName?: string | null;
  dob?: string | null;
  /** This year's birthday date (YYYY-MM-DD) */
  date: string;
  daysAway: number;
  turning?: number | null;
};

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function cleanFirstName(name: string) {
  const cleaned = name.trim().replace(/^(mr|mrs|ms|miss|dr|shri|smt)\.?\s+/i, "");
  return cleaned.split(/\s+/)[0] || name;
}

export function birthdayText(p: BirthdayPatient, clinic: ClinicInfo, template?: string) {
  const fullName = [p.firstName, p.lastName].filter(Boolean).join(" ").trim();
  const d = new Date(`${p.date}T00:00:00`);
  const dateLabel = Number.isNaN(d.getTime()) ? p.date : d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  const dayLine =
    p.daysAway === 0 ? "🌟 Today is all about you!" : p.daysAway === 1 ? "🌟 Tomorrow is all about you!" : `🌟 ${dateLabel} is all about you!`;
  return renderClinicMessage(template || clinic.birthdayMessage || DEFAULT_BIRTHDAY_MESSAGE, {
    first_name: cleanFirstName(p.firstName || fullName),
    patient_name: fullName,
    birthday_date: dateLabel,
    day_line: dayLine,
    turning_text: p.turning ? `${ordinal(p.turning)} ` : "",
    turning_short: p.turning ? `turning ${p.turning} ` : "celebrating ",
    doctor: `${clinic.doctor}${clinic.doctorDegree ? ` (${clinic.doctorDegree})` : ""}`,
    clinic_name: clinic.name,
    clinic_phone: clinic.phone,
    clinic_address: clinic.address,
  });
}

/** Today's date in India as YYYY-MM-DD. */
function indiaToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** The next `BIRTHDAY_WINDOW_DAYS` calendar days (today first) as { date, md: "MM-DD", daysAway }. */
export function birthdayWindow() {
  const [y, m, d] = indiaToday().split("-").map(Number);
  const out: { date: string; md: string; daysAway: number }[] = [];
  for (let i = 0; i < BIRTHDAY_WINDOW_DAYS; i++) {
    const dt = new Date(Date.UTC(y, m - 1, d + i));
    const iso = dt.toISOString().slice(0, 10);
    out.push({ date: iso, md: iso.slice(5), daysAway: i });
  }
  // Patients born on 29 Feb celebrate on 28 Feb in non-leap years.
  const feb28 = out.find((o) => o.md === "02-28");
  if (feb28) {
    const yr = Number(feb28.date.slice(0, 4));
    const leap = (yr % 4 === 0 && yr % 100 !== 0) || yr % 400 === 0;
    if (!leap) out.push({ date: feb28.date, md: "02-29", daysAway: feb28.daysAway });
  }
  return out;
}
