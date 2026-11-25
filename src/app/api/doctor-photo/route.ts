import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [row] = await db.select().from(settings).where(eq(settings.key, "doctorPhoto"));
    const dataUrl = (row?.value as { dataUrl?: string } | undefined)?.dataUrl;
    const m = dataUrl?.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (m) {
      return new Response(Buffer.from(m[2], "base64"), {
        headers: { "Content-Type": m[1], "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff" },
      });
    }
  } catch {}
  return new Response(null, { status: 307, headers: { Location: "/images/doctor.jpg", "Cache-Control": "no-cache" } });
}
