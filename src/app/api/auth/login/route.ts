import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSessionToken, verifyPassword } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    await ensureSeed();
    let email = "";
    let password = "";
    try {
      const body = await req.json();
      email = String(body.email ?? "");
      password = String(body.password ?? "");
    } catch {
      return Response.json({ error: "Invalid request body" }, { status: 400 });
    }
    if (!email || !password)
      return Response.json(
        { error: "Email and password required" },
        { status: 400 },
      );
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, String(email).toLowerCase().trim()));
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return Response.json(
        { error: "Invalid email or password" },
        { status: 401 },
      );
    }
    if (!user.isActive)
      return Response.json({ error: "Account is disabled" }, { status: 403 });
    const token = createSessionToken(user.id);
    const res = Response.json({
      ok: true,
      token,
      user: { id: user.id, name: user.name, email: user.email },
    });
    return res;
  } catch (e) {
    console.error("Login error", e);
    return Response.json(
      { error: e instanceof Error ? e.message : "Login failed" },
      { status: 500 },
    );
  }
}
