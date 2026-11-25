import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { handleError, requirePermission } from "@/lib/auth";
import { getAllSettings } from "@/lib/settings";
import { emailConfigured, whatsappApiConfigured } from "@/lib/notify";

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
    for (const key of ["clinic", "theme"]) {
      if (body[key] && typeof body[key] === "object") await upsert(key, body[key] as object);
    }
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
