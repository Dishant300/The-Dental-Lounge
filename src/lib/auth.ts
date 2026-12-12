import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { headers } from "next/headers";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { users, roles } from "@/db/schema";

const SECRET = process.env.SESSION_SECRET || "sadc-session-secret-change-me";

export { MODULES, ACTIONS } from "@/lib/permissions";
export type { Module, Action } from "@/lib/permissions";
import { MODULES, ACTIONS, FINANCE_MODULES, SUPER_ADMIN_EMAIL, isAdminRoleName, type Action } from "@/lib/permissions";

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const computed = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return computed.length === expected.length && timingSafeEqual(computed, expected);
}

function sign(data: string) {
  return createHmac("sha256", SECRET).update(data).digest("base64url");
}

export function createSessionToken(userId: number) {
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 })).toString(
    "base64url",
  );
  return `${payload}.${sign(payload)}`;
}

export function parseSessionToken(token: string | undefined): number | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig || sign(payload) !== sig) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (data.exp < Date.now()) return null;
    return data.uid as number;
  } catch {
    return null;
  }
}

export type SessionUser = {
  id: number;
  name: string;
  email: string;
  roleId: number | null;
  roleIds: number[];
  roleName: string;
  isSuperAdmin: boolean;
  /** Super Admin or Admin/Administrator role: may see revenue and expenses. */
  canViewFinance: boolean;
  /** Only the Super Admin account may use "Delete All". */
  canDeleteAll: boolean;
  permissions: Record<string, string[]>;
};

// Sessions travel as a bearer token (never a cookie), so they work in embedded
// previews where cookies are blocked and cannot be abused cross-site.
async function readTokens(): Promise<string[]> {
  const out: string[] = [];
  try {
    const h = await headers();
    const x = h.get("x-session-token");
    if (x) out.push(x.trim());
    const a = h.get("authorization");
    if (a) out.push(a.replace(/^Bearer\s+/i, "").trim());
  } catch {}
  return out;
}

/** Role ids assigned to a user (multi-role), falling back to the legacy single roleId. */
export function userRoleIds(user: { roleId: number | null; roleIds?: unknown }): number[] {
  const list = Array.isArray(user.roleIds) ? user.roleIds.map(Number).filter((n) => Number.isInteger(n) && n > 0) : [];
  if (!list.length && user.roleId) list.push(user.roleId);
  return [...new Set(list)];
}

export async function getSession(): Promise<SessionUser | null> {
  let uid: number | null = null;
  for (const t of await readTokens()) {
    uid = parseSessionToken(t);
    if (uid) break;
  }
  if (!uid) return null;
  const [user] = await db.select().from(users).where(eq(users.id, uid));
  if (!user || !user.isActive) return null;
  let roleName = "No role";
  let permissions: Record<string, string[]> = {};
  let hasAdminRole = false;
  const ids = userRoleIds(user);
  if (ids.length) {
    const found = await db.select().from(roles).where(inArray(roles.id, ids));
    const assigned = ids.map((id) => found.find((r) => r.id === id)).filter((r): r is (typeof found)[number] => !!r);
    if (assigned.length) {
      roleName = assigned.map((r) => r.name).join(", ");
      hasAdminRole = assigned.some((r) => isAdminRoleName(r.name));
      // A user with several roles gets every action any of their roles allows.
      const merged: Record<string, Set<string>> = {};
      for (const r of assigned) {
        for (const [mod, acts] of Object.entries(r.permissions ?? {})) {
          merged[mod] ??= new Set();
          for (const a of acts ?? []) merged[mod].add(a);
        }
      }
      permissions = Object.fromEntries(Object.entries(merged).map(([m, set]) => [m, [...set]]));
    }
  }
  if (user.isSuperAdmin) {
    roleName = "Super Admin";
    permissions = Object.fromEntries(MODULES.map((m) => [m, [...ACTIONS]]));
  }
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    roleId: user.roleId,
    roleIds: ids,
    roleName,
    isSuperAdmin: user.isSuperAdmin,
    canViewFinance: user.isSuperAdmin || hasAdminRole,
    canDeleteAll: user.isSuperAdmin && user.email.trim().toLowerCase() === SUPER_ADMIN_EMAIL,
    permissions,
  };
}

export function can(user: SessionUser | null, module: string, action: Action = "view") {
  if (!user) return false;
  if (FINANCE_MODULES.includes(module) && !user.canViewFinance) return false;
  if (user.isSuperAdmin) return true;
  return (user.permissions[module] ?? []).includes(action);
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function requirePermission(module: string, action: Action = "view") {
  const user = await getSession();
  if (!user) throw new HttpError(401, "Not authenticated");
  if (!can(user, module, action)) throw new HttpError(403, `You do not have '${action}' access to ${module}`);
  return user;
}

export function handleError(err: unknown) {
  if (err instanceof HttpError) return Response.json({ error: err.message }, { status: err.status });
  console.error(err);
  const message = err instanceof Error ? err.message : "Internal error";
  return Response.json({ error: message }, { status: 500 });
}
