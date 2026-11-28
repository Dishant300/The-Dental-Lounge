import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";
import type { ClinicInfo } from "@/lib/notify";

export type GoogleReview = {
  author: string;
  authorUrl?: string;
  authorPhoto?: string;
  rating: number;
  text: string;
  relativeTime: string;
  publishTime?: string;
};

export type GoogleReviewsData = {
  placeId: string;
  name: string;
  rating: number | null;
  total: number;
  mapsUrl: string;
  reviews: GoogleReview[];
};

type CacheEntry = { at: number; query: string; data: GoogleReviewsData | null; error?: string };

const CACHE_KEY = "googleReviewsCache";
const TTL_MS = 6 * 60 * 60 * 1000;
const ERROR_TTL_MS = 30 * 60 * 1000;
const FIELDS = ["id", "displayName", "rating", "userRatingCount", "googleMapsUri", "reviews"];

export function googleReviewsConfigured() {
  return Boolean(process.env.GOOGLE_PLACES_API_KEY);
}

/** Accepts a raw Place ID or a URL / text that contains `place_id=` / `placeid=`. */
export function cleanPlaceId(input: unknown) {
  const raw = String(input ?? "").trim();
  const m = raw.match(/place_?id[=:]([A-Za-z0-9_-]{10,})/i);
  if (m) return m[1];
  return /^[A-Za-z0-9_-]{10,}$/.test(raw) ? raw : "";
}

type ApiPlace = {
  id: string;
  displayName?: { text?: string };
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  reviews?: {
    rating?: number;
    relativePublishTimeDescription?: string;
    publishTime?: string;
    text?: { text?: string };
    originalText?: { text?: string };
    authorAttribution?: { displayName?: string; uri?: string; photoUri?: string };
  }[];
};

async function callPlaces(clinic: ClinicInfo, key: string): Promise<ApiPlace | null> {
  const headers = { "X-Goog-Api-Key": key, "Content-Type": "application/json" };
  const placeId = cleanPlaceId(clinic.googlePlaceId);
  if (placeId) {
    const res = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=en`, {
      headers: { ...headers, "X-Goog-FieldMask": FIELDS.join(",") },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Google Places returned ${res.status}`);
    return (await res.json()) as ApiPlace;
  }
  const textQuery = [clinic.name, clinic.address].filter(Boolean).join(", ");
  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: { ...headers, "X-Goog-FieldMask": FIELDS.map((f) => `places.${f}`).join(",") },
    body: JSON.stringify({ textQuery, languageCode: "en", pageSize: 1 }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Google Places returned ${res.status}`);
  const json = (await res.json()) as { places?: ApiPlace[] };
  return json.places?.[0] ?? null;
}

function normalize(p: ApiPlace): GoogleReviewsData {
  return {
    placeId: p.id,
    name: p.displayName?.text ?? "",
    rating: typeof p.rating === "number" ? p.rating : null,
    total: p.userRatingCount ?? 0,
    mapsUrl: p.googleMapsUri ?? `https://www.google.com/maps/place/?q=place_id:${p.id}`,
    reviews: (p.reviews ?? [])
      .map((r) => ({
        author: r.authorAttribution?.displayName ?? "Google user",
        authorUrl: r.authorAttribution?.uri,
        authorPhoto: r.authorAttribution?.photoUri,
        rating: r.rating ?? 5,
        text: (r.originalText?.text || r.text?.text || "").trim(),
        relativeTime: r.relativePublishTimeDescription ?? "",
        publishTime: r.publishTime,
      }))
      .filter((r) => r.text),
  };
}

/** Live Google rating + latest reviews for the clinic, cached in the database for 6 hours. */
export async function getGoogleReviews(clinic: ClinicInfo, opts: { force?: boolean } = {}): Promise<{ data: GoogleReviewsData | null; error?: string }> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return { data: null, error: "GOOGLE_PLACES_API_KEY is not configured" };
  const query = cleanPlaceId(clinic.googlePlaceId) || `${clinic.name}|${clinic.address}`;

  try {
    const [row] = await db.select().from(settings).where(eq(settings.key, CACHE_KEY));
    const cached = row?.value as CacheEntry | undefined;
    if (!opts.force && cached && cached.query === query && Date.now() - cached.at < (cached.data ? TTL_MS : ERROR_TTL_MS)) {
      return { data: cached.data, error: cached.error };
    }

    let entry: CacheEntry;
    try {
      const place = await callPlaces(clinic, key);
      entry = { at: Date.now(), query, data: place ? normalize(place) : null, error: place ? undefined : "Clinic not found on Google Maps — add the Google Place ID in Settings" };
    } catch (e) {
      console.error("Google reviews fetch failed", e);
      // Keep showing the last good reviews if Google is temporarily unavailable.
      if (cached?.data && cached.query === query) return { data: cached.data };
      entry = { at: Date.now(), query, data: null, error: e instanceof Error ? e.message : "Google reviews unavailable" };
    }
    if (row) await db.update(settings).set({ value: entry, updatedAt: new Date() }).where(eq(settings.key, CACHE_KEY));
    else await db.insert(settings).values({ key: CACHE_KEY, value: entry }).onConflictDoNothing();
    return { data: entry.data, error: entry.error };
  } catch (e) {
    console.error("Google reviews cache failed", e);
    return { data: null, error: "Google reviews unavailable" };
  }
}
