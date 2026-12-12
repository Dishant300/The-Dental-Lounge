import { eq } from "drizzle-orm";
import { db } from "@/db";
import { roles, users } from "@/db/schema";
import { getSession, handleError, HttpError, userRoleIds } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Names offered in every "Dentist / Doctor" dropdown: active users holding the Dentist role
 * (alone or alongside other roles such as Admin). Admin-only and Super Admin accounts are excluded.
 */
export async function GET() {
  try {
    if (!(await getSession())) throw new HttpError(401, "Not authenticated");
    const [userRows, roleRows] = await Promise.all([
      db.select({ name: users.name, isSuperAdmin: users.isSuperAdmin, roleId: users.roleId, roleIds: users.roleIds }).from(users).where(eq(users.isActive, true)),
      db.select({ id: roles.id, name: roles.name }).from(roles),
    ]);
    const roleName = new Map(roleRows.map((r) => [r.id, r.name]));
    const rows = userRows.map((u) => ({ name: u.name, isSuperAdmin: u.isSuperAdmin, roles: userRoleIds(u).map((id) => roleName.get(id) ?? "") }));

    const isDentist = (r: (typeof rows)[number]) => !r.isSuperAdmin && r.roles.some((n) => /dentist/i.test(n));
    const ordered = rows
      .filter(isDentist)
      .map((r) => ({ name: r.name, kind: "dentist" as const }))
      .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));
    const seen = new Set<string>();
    const dentists = ordered.filter((d) => {
      const key = (d.name ?? "").toLowerCase().replace(/^\s*dr\.?\s+/, "").replace(/\s+/g, " ").trim();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return Response.json({ dentists }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return handleError(e);
  }
}
