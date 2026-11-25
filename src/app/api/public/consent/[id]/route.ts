import { eq } from "drizzle-orm";
import { db } from "@/db";
import { patientConsents, patients } from "@/db/schema";
import { handleError } from "@/lib/auth";
import { getAllSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const [c] = await db.select().from(patientConsents).where(eq(patientConsents.id, Number(id)));
    if (!c) return Response.json({ error: "Consent not found" }, { status: 404 });
    const [p] = await db.select().from(patients).where(eq(patients.id, c.patientId));
    const { clinic } = await getAllSettings();
    return Response.json({ clinic: { name: clinic.name, doctor: clinic.doctor, doctorDegree: clinic.doctorDegree, doctorTitle: clinic.doctorTitle, address: clinic.address }, consent: c, patient: p ? { name: `${p.firstName} ${p.lastName ?? ""}`.trim(), code: p.patientCode } : null });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const b = await req.json();
    if (!b.signature || !b.signedBy) return Response.json({ error: "Signature and name are required" }, { status: 400 });
    const [updated] = await db
      .update(patientConsents)
      .set({ signature: String(b.signature), signedBy: String(b.signedBy), witness: b.witness ? String(b.witness) : null, signedAt: new Date(), status: "signed" })
      .where(eq(patientConsents.id, Number(id)))
      .returning();
    if (!updated) return Response.json({ error: "Consent not found" }, { status: 404 });
    return Response.json({ ok: true, consent: updated });
  } catch (e) {
    return handleError(e);
  }
}
