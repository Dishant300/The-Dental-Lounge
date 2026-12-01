import { eq } from "drizzle-orm";
import { db } from "@/db";
import { roles, users } from "@/db/schema";
import { getSession, handleError, HttpError, userRoleIds } from "@/lib/auth";
import { getAllSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

/**
 * Names offered in every "Dentist / Doctor" dropdown: the clinic's lead doctor (Settings),
 * active administrators (never Super Admin accounts), then active users with the Dentist role.
 */
export async function GET() {
  try {
    if (!(await getSession())) throw new HttpError(401, "Not authenticated");
    const { clinic } = await getAllSettings();
    const [userRows, roleRows] = await Promise.all([
      db.select({ name: users.name, isSuperAdmin: users.isSuperAdmin, roleId: users.roleId, roleIds: users.roleIds }).from(users).where(eq(users.isActive, true)),
      db.select({ id: roles.id, name: roles.name }).from(roles),
    ]);
    const roleName = new Map(roleRows.map((r) => [r.id, r.name]));
    const rows = userRows.map((u) => ({ name: u.name, isSuperAdmin: u.isSuperAdmin, roles: userRoleIds(u).map((id) => roleName.get(id) ?? "") }));

    // Super Admin accounts (and anyone holding a "Super Admin" role) are never offered as a dentist.
    const isSuper = (r: (typeof rows)[number]) => r.isSuperAdmin || r.roles.some((n) => /super\s*admin/i.test(n));
    const isAdmin = (r: (typeof rows)[number]) => r.roles.some((n) => /admin/i.test(n));
    const isDentist = (r: (typeof rows)[number]) => r.roles.some((n) => /dentist|doctor/i.test(n));
    const ordered = [
      ...(clinic.doctor ? [{ name: clinic.doctor, kind: "admin" as const }] : []),
      ...rows.filter((r) => !isSuper(r) && isAdmin(r)).map((r) => ({ name: r.name, kind: "admin" as const })),
      ...rows.filter((r) => !isSuper(r) && !isAdmin(r) && isDentist(r)).map((r) => ({ name: r.name, kind: "dentist" as const })),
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
