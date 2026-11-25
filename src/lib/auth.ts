import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, roles } from "@/db/schema";

const SECRET = process.env.SESSION_SECRET || "sadc-session-secret-change-me";

export { MODULES, ACTIONS } from "@/lib/permissions";
export type { Module, Action } from "@/lib/permissions";
import { MODULES, ACTIONS, type Action } from "@/lib/permissions";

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
  roleName: string;
  isSuperAdmin: boolean;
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
  if (user.roleId) {
    const [role] = await db.select().from(roles).where(eq(roles.id, user.roleId));
    if (role) {
      roleName = role.name;
      permissions = role.permissions ?? {};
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
    roleName,
    isSuperAdmin: user.isSuperAdmin,
    permissions,
  };
}

export function can(user: SessionUser | null, module: string, action: Action = "view") {
  if (!user) return false;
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
