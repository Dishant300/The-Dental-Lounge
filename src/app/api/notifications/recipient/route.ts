import { eq } from "drizzle-orm";
import { db } from "@/db";
import { appointments, invoices, patients, quotes } from "@/db/schema";
import { handleError, requirePermission } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Looks up the patient's phone and email for a message, so staff never have to retype them. */
export async function GET(req: Request) {
  try {
    await requirePermission("notifications", "create");
    const sp = new URL(req.url).searchParams;
    const id = Number(sp.get("id")) || 0;
    const type = sp.get("type");
    let patientId = Number(sp.get("patientId")) || 0;
    let phone: string | null = null;
    let email: string | null = null;
    let name: string | null = null;
    if (type === "appointment" && id) {
      const [a] = await db.select().from(appointments).where(eq(appointments.id, id));
      if (a) {
        phone = a.phone;
        email = a.email;
        name = a.patientName;
        patientId = patientId || a.patientId || 0;
      }
    } else if (type === "invoice" && id) {
      const [i] = await db.select().from(invoices).where(eq(invoices.id, id));
      if (i) patientId = patientId || i.patientId;
    } else if (type === "quote" && id) {
      const [q] = await db.select().from(quotes).where(eq(quotes.id, id));
      if (q) patientId = patientId || q.patientId;
    }
    if (patientId) {
      const [p] = await db.select().from(patients).where(eq(patients.id, patientId));
      if (p) {
        phone = phone || p.phone;
        email = email || p.email;
        name = name || `${p.firstName} ${p.lastName ?? ""}`.trim();
      }
    }
    return Response.json({ phone, email, name });
  } catch (e) {
    return handleError(e);
  }
}
