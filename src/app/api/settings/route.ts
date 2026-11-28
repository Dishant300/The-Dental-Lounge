import { eq } from "drizzle-orm";
import { db } from "@/db";
import { campaigns, settings } from "@/db/schema";
import { handleError, requirePermission } from "@/lib/auth";
import { getAllSettings } from "@/lib/settings";
import { emailConfigured, whatsappApiConfigured, type ClinicInfo } from "@/lib/notify";
import { applyPairs, syncClinicText } from "@/lib/clinic-sync";
import { sanitizeIdPrefix } from "@/lib/clinic-id";
import { cleanPlaceId } from "@/lib/google-reviews";

export const dynamic = "force-dynamic";

const LOGO_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

export async function GET() {
  try {
    const s = await getAllSettings();
    const assets = await db.select({ key: settings.key }).from(settings).where(eq(settings.key, "logo"));
    const doctorPhotos = await db.select({ key: settings.key }).from(settings).where(eq(settings.key, "doctorPhoto"));
    return Response.json({ ...s, hasLogo: assets.length > 0, hasDoctorPhoto: doctorPhotos.length > 0, integrations: { email: emailConfigured(), whatsappApi: whatsappApiConfigured() } });
  } catch (e) {
    return handleError(e);
  }
}

export async function PUT(req: Request) {
  try {
    await requirePermission("settings", "edit");
    const body = (await req.json()) as Record<string, unknown>;
    const upsert = async (key: string, value: object) => {
      const [existing] = await db.select({ key: settings.key }).from(settings).where(eq(settings.key, key));
      if (existing) await db.update(settings).set({ value, updatedAt: new Date() }).where(eq(settings.key, key));
      else await db.insert(settings).values({ key, value });
    };
    if (body.clinic && typeof body.clinic === "object") {
      const { clinic: prev } = await getAllSettings();
      const incoming = { ...prev, ...(body.clinic as Partial<ClinicInfo>) } as ClinicInfo;
      incoming.idPrefix = sanitizeIdPrefix(incoming.idPrefix);
      incoming.mapUrl = String(incoming.mapUrl ?? "").trim();
      incoming.googlePlaceId = cleanPlaceId(incoming.googlePlaceId);
      incoming.feedbackUrl = String(incoming.feedbackUrl ?? "").trim();
      // Keep custom messages in step with the new clinic name, doctor and location details.
      const { clinic, pairs } = syncClinicText(prev, incoming);
      await upsert("clinic", clinic);
      if (pairs.length) {
        const rows = await db.select().from(campaigns);
        const fields = ["whatsappMessage", "titleEn", "titleHi", "subtitleEn", "subtitleHi", "messageEn", "messageHi"] as const;
        for (const row of rows) {
          const patch: Record<string, string> = {};
          for (const f of fields) {
            const v = row[f];
            if (typeof v === "string" && v) {
              const updated = applyPairs(v, pairs);
              if (updated !== v) patch[f] = updated;
            }
          }
          if (Object.keys(patch).length) await db.update(campaigns).set(patch).where(eq(campaigns.id, row.id));
        }
      }
    }
    if (body.theme && typeof body.theme === "object") await upsert("theme", body.theme as object);
    for (const [key, label] of [["logo", "Clinic logo"], ["doctorPhoto", "Doctor photo"]] as const) {
      if (body[key] === null) await db.delete(settings).where(eq(settings.key, key));
      else if (typeof body[key] === "string") {
        if (!LOGO_RE.test(body[key] as string)) return Response.json({ error: `${label} must be a PNG, JPG or WebP image` }, { status: 400 });
        if ((body[key] as string).length > 900_000) return Response.json({ error: `${label} is too large (max about 600 KB)` }, { status: 400 });
        await upsert(key, { dataUrl: body[key] as string });
      }
    }
    const s = await getAllSettings();
    const [logo, doctorPhoto] = await Promise.all([
      db.select({ key: settings.key }).from(settings).where(eq(settings.key, "logo")),
      db.select({ key: settings.key }).from(settings).where(eq(settings.key, "doctorPhoto")),
    ]);
    return Response.json({ ...s, hasLogo: logo.length > 0, hasDoctorPhoto: doctorPhoto.length > 0 });
  } catch (e) {
    return handleError(e);
  }
}
