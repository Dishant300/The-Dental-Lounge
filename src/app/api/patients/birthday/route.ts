import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { getStore } from "@netlify/blobs";
import { db } from "@/db";
import { notifications, patients } from "@/db/schema";
import { handleError, requirePermission } from "@/lib/auth";
import { getAllSettings } from "@/lib/settings";
import { sendWhatsApp, whatsappApiConfigured } from "@/lib/notify";
import { birthdayText, birthdayWindow } from "@/lib/birthday";

export const dynamic = "force-dynamic";

/**
 * Sends (WhatsApp Cloud API) or prepares (click-to-chat link) a birthday wish for a patient.
 * Body: { patientId: number, message?: string, card?: string (image data URL), cardPage?: string, logOnly?: boolean, cardOnly?: boolean }
 * The card is saved and a link to it is added at the end of the wish, so it reaches the patient with the message.
 * `cardOnly` saves the card and returns a WhatsApp link carrying only the card link, to share with anyone.
 * `logOnly` records a wish the user already shared from their phone (card + message) without sending again.
 * With the Cloud API configured, the greeting card (or the clinic logo as a fallback) is attached as an
 * image with the wish as its caption.
 */
export async function GET() {
  try {
    await requirePermission("dashboard", "view");
    return Response.json({ cloudApi: whatsappApiConfigured() });
  } catch (e) {
    return handleError(e);
  }
}

/**
 * Stores the greeting card under a random id that can't be guessed.
 * Returns the public card page (shared as a link in WhatsApp) and the raw image (for the Cloud API).
 */
async function storeCard(card: unknown, origin: string) {
  if (typeof card !== "string") return null;
  const m = card.match(/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/);
  if (!m || m[2].length > 4_000_000) return null;
  try {
    const id = randomBytes(9).toString("base64url");
    const key = `${id}.${m[1] === "png" ? "png" : "jpg"}`;
    const bytes = Buffer.from(m[2], "base64");
    await getStore("birthday-cards").set(key, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
    return { page: `${origin}/card/${id}`, image: `${origin}/api/patients/birthday/card/${key}` };
  } catch {
    return null;
  }
}

/** Reuses a card link from this composer session when it's one of ours, otherwise stores the card. */
async function cardLinks(body: { card?: unknown; cardPage?: unknown }, origin: string) {
  if (typeof body.cardPage === "string") {
    const m = body.cardPage.match(/^(.*)\/card\/([A-Za-z0-9_-]{12})$/);
    if (m && m[1] === origin) return { page: body.cardPage, image: `${origin}/api/patients/birthday/card/${m[2]}.jpg` };
  }
  return storeCard(body.card, origin);
}

function withCardLink(message: string, page?: string | null) {
  if (!page || message.includes(page)) return message;
  return `${message.trimEnd()}\n\n🎁 Your birthday card: ${page}`;
}
export async function POST(req: Request) {
  try {
    const user = await requirePermission("dashboard", "view");
    const body = await req.json();
    const origin = new URL(req.url).origin;

    // Card only, for sharing with anyone on WhatsApp (no patient, no message).
    if (body.cardOnly) {
      const links = await cardLinks(body, origin);
      if (!links) return Response.json({ error: "Could not save the birthday card" }, { status: 400 });
      return Response.json({ cardPage: links.page, link: `https://api.whatsapp.com/send?text=${encodeURIComponent(links.page)}` });
    }

    const patientId = Number(body.patientId);
    if (!patientId) return Response.json({ error: "Patient ID is required" }, { status: 400 });
    const [patient] = await db.select().from(patients).where(eq(patients.id, patientId));
    if (!patient) return Response.json({ error: "Patient not found" }, { status: 404 });

    const { clinic } = await getAllSettings();
    const md = patient.dob ? String(patient.dob).slice(5, 10) : "";
    const w = birthdayWindow().find((x) => x.md === md);
    const born = patient.dob ? Number(String(patient.dob).slice(0, 4)) : 0;
    const date = w?.date ?? new Date().toISOString().slice(0, 10);
    const turning = born ? Number(date.slice(0, 4)) - born : null;
    const custom = typeof body.message === "string" ? body.message.trim() : "";
    const text =
      custom ||
      birthdayText(
        { firstName: patient.firstName, lastName: patient.lastName, dob: patient.dob, date, daysAway: w?.daysAway ?? 0, turning: turning && turning > 0 && turning < 130 ? turning : null },
        clinic,
      );
    const links = body.logOnly ? null : await cardLinks(body, origin);
    const message = withCardLink(text, links?.page);

    const label = [patient.firstName, patient.lastName].filter(Boolean).join(" ");
    const recipient = (patient.phone ?? "").trim();
    if (!recipient) {
      return Response.json({
        ok: false,
        cardPage: links?.page ?? null,
        results: [{ target: "patient", label, recipient: null, message, status: "skipped", link: null, error: "No mobile number saved for this patient" }],
      });
    }

    if (body.logOnly) {
      await db.insert(notifications).values({
        patientId: patient.id, channel: "whatsapp", type: "birthday", recipient, subject: "Birthday wish (card shared)", message, status: "shared", sentBy: user.name,
      });
      return Response.json({ ok: true });
    }

    const imageUrl = whatsappApiConfigured() ? links?.image ?? `${origin}/api/logo` : undefined;
    const sent = await sendWhatsApp(recipient, message, imageUrl);
    const link = "link" in sent ? sent.link : null;
    const error = "error" in sent ? sent.error ?? null : null;
    await db.insert(notifications).values({
      patientId: patient.id,
      channel: "whatsapp",
      type: "birthday",
      recipient,
      subject: "Birthday wish",
      message,
      status: sent.status,
      link,
      error,
      sentBy: user.name,
    });
    return Response.json({
      ok: sent.status === "sent" || sent.status === "link",
      cardPage: links?.page ?? null,
      results: [{ target: "patient", label, recipient, message, status: sent.status, link, error }],
    });
  } catch (e) {
    return handleError(e);
  }
}
