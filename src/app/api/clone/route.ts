import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { getSession, handleError, HttpError } from "@/lib/auth";
import { cloneProject, cloneTokenConfigured, getCloneSource, type CloneResult } from "@/lib/netlify-clone";

export const dynamic = "force-dynamic";

async function requireSuperAdmin() {
  const user = await getSession();
  if (!user) throw new HttpError(401, "Not authenticated");
  if (!user.isSuperAdmin) throw new HttpError(403, "Only the Super Admin can clone this project");
  return user;
}

async function getClones(): Promise<CloneResult[]> {
  const [row] = await db.select().from(settings).where(eq(settings.key, "clones"));
  return Array.isArray(row?.value) ? (row.value as CloneResult[]) : [];
}

export async function GET() {
  try {
    await requireSuperAdmin();
    const configured = cloneTokenConfigured();
    let source = null;
    let sourceError: string | null = null;
    if (configured) {
      try {
        source = await getCloneSource();
      } catch (e) {
        sourceError = e instanceof Error ? e.message : "Could not read this project";
      }
    }
    return Response.json({ configured, source, sourceError, clones: await getClones() });
  } catch (e) {
    return handleError(e);
  }
}

const NAME_RE = /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/;
const str = (v: unknown, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: Request) {
  try {
    await requireSuperAdmin();
    if (!cloneTokenConfigured()) return Response.json({ error: "Cloning is not set up yet: the Netlify access token is missing" }, { status: 400 });
    const body = (await req.json()) as Record<string, unknown>;
    const projectName = str(body.projectName, 63).toLowerCase();
    if (!NAME_RE.test(projectName)) {
      return Response.json({ error: "Project name must be 3–63 characters: lowercase letters, numbers and hyphens (not at the start or end)" }, { status: 400 });
    }
    const clinicName = str(body.clinicName, 120);
    if (!clinicName) return Response.json({ error: "Clinic name is required" }, { status: 400 });
    const clinic: Record<string, string> = { name: clinicName };
    for (const k of ["doctor", "phone", "whatsapp", "email", "address", "tagline"]) {
      const v = str(body[k]);
      if (v) clinic[k] = v;
    }
    if (clinic.whatsapp) clinic.whatsapp = clinic.whatsapp.replace(/\D/g, "");
    if (clinic.whatsapp) clinic.doctorWhatsapp = clinic.whatsapp;

    const result = await cloneProject({ projectName, clinic });
    const clones = await getClones();
    const value = [result, ...clones].slice(0, 200);
    const [existing] = await db.select({ key: settings.key }).from(settings).where(eq(settings.key, "clones"));
    if (existing) await db.update(settings).set({ value, updatedAt: new Date() }).where(eq(settings.key, "clones"));
    else await db.insert(settings).values({ key: "clones", value });
    return Response.json({ clone: result });
  } catch (e) {
    return handleError(e);
  }
}
