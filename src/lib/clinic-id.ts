/* Client-safe helpers for the clinic's patient ID prefix and Google Maps location. */

type ClinicLike = { name?: string; idPrefix?: string; address?: string; mapUrl?: string };

const SKIP_WORDS = new Set(["and", "of", "&"]);

/** Short form of the clinic name, e.g. "Shree Arihant Dental Clinic" → "SADC". */
export function clinicShortCode(name: string | undefined) {
  const words = String(name ?? "")
    .replace(/[^A-Za-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !SKIP_WORDS.has(w.toLowerCase()));
  if (!words.length) return "PT";
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.map((w) => w[0]).join("").slice(0, 6).toUpperCase();
}

/** Keep only letters/digits so the prefix is safe to print and search. */
export function sanitizeIdPrefix(value: string | undefined) {
  return String(value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
}

/** Prefix used for new patient IDs: the custom one from Settings, otherwise the clinic short name. */
export function patientIdPrefix(clinic: ClinicLike) {
  return sanitizeIdPrefix(clinic.idPrefix) || clinicShortCode(clinic.name);
}

/** Generates a patient ID such as SADC-2611-K9Q2. */
export function genPatientCode(clinic: ClinicLike) {
  const d = new Date();
  const ym = `${d.getFullYear().toString().slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}`;
  return `${patientIdPrefix(clinic)}-${ym}-${Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, "0")}`;
}

/** Pulls the src out of a pasted <iframe> embed snippet; otherwise returns the trimmed text. */
function extractUrl(value: string) {
  const v = value.trim();
  const m = v.match(/src=["']([^"']+)["']/i);
  return m ? m[1] : v;
}

function isGoogleMapsUrl(u: URL) {
  return /(^|\.)google\.[a-z.]+$/i.test(u.hostname) || /^(maps\.app\.goo\.gl|goo\.gl)$/i.test(u.hostname);
}

/** Link patients can open for directions. Falls back to a Google Maps search for the address. */
export function mapLink(clinic: ClinicLike) {
  const raw = extractUrl(clinic.mapUrl ?? "");
  if (raw) {
    try {
      const u = new URL(raw);
      if (u.protocol === "https:" || u.protocol === "http:") {
        // An embed URL is not a good link to share; turn it into a normal maps link when we can.
        if (u.pathname.startsWith("/maps/embed")) {
          const q = u.searchParams.get("q");
          if (q) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
        } else return u.toString();
      }
    } catch {
      /* not a URL — fall through to the address */
    }
  }
  const query = [clinic.name, clinic.address].filter(Boolean).join(", ");
  return query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : "";
}

/** URL for an embedded map iframe (no API key needed). */
export function mapEmbedUrl(clinic: ClinicLike) {
  const raw = extractUrl(clinic.mapUrl ?? "");
  let query = "";
  if (raw) {
    try {
      const u = new URL(raw);
      if (isGoogleMapsUrl(u)) {
        if (u.pathname.startsWith("/maps/embed") || u.searchParams.get("output") === "embed") return u.toString();
        const at = u.pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/) ?? raw.match(/[?&](?:q|query|ll)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
        const place = u.pathname.match(/\/maps\/place\/([^/]+)/);
        if (at) query = `${at[1]},${at[2]}`;
        else if (place) query = decodeURIComponent(place[1].replace(/\+/g, " "));
        else query = u.searchParams.get("q") || u.searchParams.get("query") || "";
      }
    } catch {
      /* ignore */
    }
  }
  if (!query) query = [clinic.name, clinic.address].filter(Boolean).join(", ");
  return query ? `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=16&output=embed` : "";
}
