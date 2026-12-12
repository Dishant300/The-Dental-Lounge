import type { ClinicInfo } from "@/lib/notify";

/** Clinic details whose old values are swapped for the new ones inside saved text. */
const SYNCED_KEYS = ["name", "doctor", "doctorDegree", "address", "phone", "email", "hours", "whatsapp", "feedbackUrl", "mapUrl"] as const;

/** Free-text clinic fields that may mention the details above. */
export const SYNCED_TEXT_FIELDS = [
  "patientRegistrationMessage",
  "patientAppointmentMessage",
  "doctorAppointmentMessage",
  "feedbackMessage",
  "birthdayMessage",
  "tagline",
  "doctorBio",
  "address",
] as const;

type Pair = { key: string; from: string; to: string };

function firstName(name: string) {
  return name.trim().replace(/^(dr|mr|mrs|ms)\.?\s+/i, "").split(/\s+/)[0] ?? "";
}

/** Old → new value pairs for every detail that changed between two versions of the clinic profile. */
export function changedClinicPairs(prev: Partial<ClinicInfo>, next: Partial<ClinicInfo>): Pair[] {
  const pairs: Pair[] = [];
  for (const key of SYNCED_KEYS) {
    const from = String(prev[key] ?? "").trim();
    const to = String(next[key] ?? "").trim();
    if (from.length >= 3 && to && from !== to) pairs.push({ key, from, to });
  }
  // "Dr. Shreni" style short references to the doctor in bios and messages.
  const oldDoc = String(prev.doctor ?? "");
  const newDoc = String(next.doctor ?? "");
  const oldFirst = firstName(oldDoc);
  const newFirst = firstName(newDoc);
  if (oldDoc.trim() !== newDoc.trim() && oldFirst.length >= 3 && newFirst && oldFirst !== newFirst) {
    pairs.push({ key: "doctor", from: `Dr. ${oldFirst}`, to: `Dr. ${newFirst}` });
    pairs.push({ key: "doctor", from: `Dr ${oldFirst}`, to: `Dr ${newFirst}` });
  }
  // Longest first so a full name wins over its shorter forms.
  return pairs.sort((a, b) => b.from.length - a.from.length);
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Replaces every old value with its new value in one pass (no cascading replacements). */
export function applyPairs(text: string, pairs: Pair[]) {
  if (!text || !pairs.length) return text;
  const map = new Map(pairs.map((p) => [p.from, p.to]));
  const re = new RegExp([...map.keys()].map(escapeRe).join("|"), "g");
  return text.replace(re, (m) => map.get(m) ?? m);
}

/** Returns the new clinic profile with stale names, doctor and location details updated inside its text fields. */
export function syncClinicText(prev: Partial<ClinicInfo>, next: ClinicInfo): { clinic: ClinicInfo; pairs: Pair[] } {
  const pairs = changedClinicPairs(prev, next);
  if (!pairs.length) return { clinic: next, pairs };
  const out = { ...next } as ClinicInfo & Record<string, unknown>;
  for (const field of SYNCED_TEXT_FIELDS) {
    const v = out[field];
    // A field never rewrites itself from its own old value (e.g. an edited address keeps what was typed).
    if (typeof v === "string") out[field] = applyPairs(v, pairs.filter((p) => p.key !== field));
  }
  return { clinic: out, pairs };
}
