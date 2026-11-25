import { eq } from "drizzle-orm";
import { db } from "@/db";
import { campaigns } from "@/db/schema";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const campaignId = Number(id);
  if (!campaignId) return new Response("Not found", { status: 404 });
  const [row] = await db.select().from(campaigns).where(eq(campaigns.id, campaignId));
  const m = row?.posterDataUrl?.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return new Response("Poster not found", { status: 404 });
  return new Response(Buffer.from(m[2], "base64"), {
    headers: {
      "Content-Type": m[1],
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
