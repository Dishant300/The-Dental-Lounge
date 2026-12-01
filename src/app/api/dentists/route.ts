import { eq } from "drizzle-orm";
import { db } from "@/db";
import { roles, users } from "@/db/schema";
import { getSession, handleError, HttpError } from "@/lib/auth";
import { getAllSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

/**
 * Names offered in every "Dentist / Doctor" dropdown: the clinic's lead doctor (Settings),
 * active administrators, then active users with the Dentist role.
 */
export async function GET() {
  try {
    if (!(await getSession())) throw new HttpError(401, "Not authenticated");
    const { clinic } = await getAllSettings();
    const rows = await db
      .select({ name: users.name, isSuperAdmin: users.isSuperAdmin, role: roles.name })
      .from(users)
      .leftJoin(roles, eq(users.roleId, roles.id))
      .where(eq(users.isActive, true));

    const isAdmin = (r: (typeof rows)[number]) => r.isSuperAdmin || /admin/i.test(r.role ?? "");
    const isDentist = (r: (typeof rows)[number]) => /dentist|doctor/i.test(r.role ?? "");
    const ordered = [
      ...(clinic.doctor ? [{ name: clinic.doctor, kind: "admin" as const }] : []),
      ...rows.filter(isAdmin).map((r) => ({ name: r.name, kind: "admin" as const })),
      ...rows.filter((r) => !isAdmin(r) && isDentist(r)).map((r) => ({ name: r.name, kind: "dentist" as const })),
    ];
    const seen = new Set<string>();
    const dentists = ordered.filter((d) => {
      const key = d.name?.trim().toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return Response.json({ dentists });
  } catch (e) {
    return handleError(e);
  }
}
