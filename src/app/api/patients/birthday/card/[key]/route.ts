import { getStore } from "@netlify/blobs";
import { CARD_ID_RE } from "@/lib/birthday-card";

export const dynamic = "force-dynamic";

/**
 * Public URL for a birthday greeting card, so the WhatsApp Cloud API can fetch it and attach it to the wish.
 * Keys are random ids, so cards can't be guessed or listed.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const m = key.match(/^(.+)\.(jpg|png)$/);
  if (!m || !CARD_ID_RE.test(m[1])) return new Response("Not found", { status: 404 });
  const data = await getStore("birthday-cards").get(key, { type: "arrayBuffer" });
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(data, {
    headers: {
      "Content-Type": key.endsWith(".png") ? "image/png" : "image/jpeg",
      "Cache-Control": "public, max-age=604800, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
