import { inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { notifications, patients } from "@/db/schema";
import { handleError, requirePermission } from "@/lib/auth";
import { normalizePhone, sendWhatsApp, whatsappApiConfigured } from "@/lib/notify";
import { getAllSettings, isWebsiteEnabled } from "@/lib/settings";
import { renderCampaignMessage } from "@/lib/festivals";

export const dynamic = "force-dynamic";

/**
 * Body: {
 *   mode: "single" | "all" | "selected" | "broadcast",
 *   audience?: "all" | "selected",   // broadcast only
 *   broadcastName?: string,           // broadcast only — greeting used instead of each patient's name
 *   patientId?: number,
 *   patientIds?: number[],
 *   phone?: string,
 *   patientName?: string,
 *   messageTemplate: string,
 *   offer?: string,
 *   campaignId?: number,
 *   campaignName?: string,
 * }
 */
export async function POST(req: Request) {
  try {
    const user = await requirePermission("notifications", "create");
    const b = await req.json();
    const { clinic } = await getAllSettings();
    const origin = new URL(req.url).origin;
    const bookingLink = isWebsiteEnabled(clinic) ? `${origin}/book` : clinic.phone;
    const campaignId = b.campaignId ? Number(b.campaignId) : null;
    const imageUrl = campaignId && whatsappApiConfigured() ? `${origin}/api/campaigns/${campaignId}/poster` : undefined;
    const template = String(b.messageTemplate ?? "").trim();
    if (!template) return Response.json({ error: "WhatsApp message cannot be empty" }, { status: 400 });

    const wantsSelection = b.mode === "selected" || (b.mode === "broadcast" && b.audience === "selected");
    if (wantsSelection && (!Array.isArray(b.patientIds) || b.patientIds.length === 0)) {
      return Response.json({ error: "Select at least one patient" }, { status: 400 });
    }

    type Target = { patientId: number | null; patientName: string; phone: string };
    const targets: Target[] = [];

    if (b.mode === "single") {
      if (b.patientId) {
        const rows = await db.select().from(patients).where(inArray(patients.id, [Number(b.patientId)]));
        const p = rows[0];
        if (!p) return Response.json({ error: "Patient not found" }, { status: 404 });
        const phone = String(b.phone || p.phone || "").trim();
        if (!phone) return Response.json({ error: "This patient has no phone / WhatsApp number saved" }, { status: 400 });
        targets.push({ patientId: p.id, patientName: `${p.firstName} ${p.lastName ?? ""}`.trim(), phone });
      } else {
        const phone = String(b.phone ?? "").trim();
        if (!phone) return Response.json({ error: "Enter a patient or mobile number" }, { status: 400 });
        targets.push({ patientId: null, patientName: String(b.patientName || "Valued Patient").trim(), phone });
      }
    } else if (wantsSelection) {
      const ids = b.patientIds.map((x: unknown) => Number(x)).filter(Boolean);
      const rows = await db.select().from(patients).where(inArray(patients.id, ids));
      for (const p of rows) {
        if (!p.phone?.trim()) continue;
        targets.push({ patientId: p.id, patientName: `${p.firstName} ${p.lastName ?? ""}`.trim(), phone: p.phone.trim() });
      }
    } else {
      const rows = await db.select().from(patients).where(sql`coalesce(trim(${patients.phone}), '') <> ''`);
      for (const p of rows) {
        if (!p.phone?.trim()) continue;
        targets.push({ patientId: p.id, patientName: `${p.firstName} ${p.lastName ?? ""}`.trim(), phone: p.phone.trim() });
      }
    }

    if (!targets.length) {
      return Response.json({ error: "No patients with a valid phone number matched your selection" }, { status: 400 });
    }

    // De-duplicate by phone number so a family sharing one number gets the message once.
    const seen = new Set<string>();
    const uniqueTargets = targets.filter((t) => {
      const key = normalizePhone(t.phone);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    if (b.mode === "broadcast") {
      // One common message for everyone (no per-patient personalization).
      const common = renderCampaignMessage(template, clinic, {
        patientName: String(b.broadcastName || "Valued Patient").trim(),
        offer: String(b.offer ?? ""),
        bookingLink,
      });
      const shareLink = `https://api.whatsapp.com/send?text=${encodeURIComponent(common)}`;
      const subject = b.campaignName ? `Broadcast: ${String(b.campaignName)}` : "WhatsApp Broadcast";
      const cloudApi = whatsappApiConfigured();
      const results = [];
      if (cloudApi) {
        for (const t of uniqueTargets) {
          const sent = await sendWhatsApp(t.phone, common, imageUrl);
          const link = "link" in sent ? sent.link : null;
          const error = "error" in sent ? sent.error ?? null : null;
          await db.insert(notifications).values({
            patientId: t.patientId,
            channel: "whatsapp",
            type: "campaign",
            recipient: t.phone,
            subject,
            message: common,
            status: sent.status,
            link,
            error,
            sentBy: user.name,
          });
          results.push({ patientId: t.patientId, patientName: t.patientName, phone: t.phone, message: common, status: sent.status, link, error });
        }
      } else {
        await db.insert(notifications).values({
          patientId: null,
          channel: "whatsapp",
          type: "campaign",
          recipient: `Broadcast (${uniqueTargets.length} patients)`,
          subject,
          message: common,
          status: "link",
          link: shareLink,
          error: null,
          sentBy: user.name,
        });
        for (const t of uniqueTargets) {
          results.push({ patientId: t.patientId, patientName: t.patientName, phone: t.phone, message: common, status: "link", link: null, error: null });
        }
      }
      return Response.json({
        ok: true,
        broadcast: true,
        cloudApi,
        total: results.length,
        sentCount: results.filter((r) => r.status === "sent").length,
        message: common,
        shareLink,
        phones: uniqueTargets.map((t) => t.phone),
        results,
      });
    }

    const results = [];
    for (const t of uniqueTargets) {
      const personalized = renderCampaignMessage(template, clinic, {
        patientName: t.patientName,
        offer: String(b.offer ?? ""),
        bookingLink,
      });
      const sent = await sendWhatsApp(t.phone, personalized, imageUrl);
      const link = "link" in sent ? sent.link : null;
      const error = "error" in sent ? sent.error ?? null : null;
      await db.insert(notifications).values({
        patientId: t.patientId,
        channel: "whatsapp",
        type: "campaign",
        recipient: t.phone,
        subject: b.campaignName ? `Campaign: ${String(b.campaignName)}` : "WhatsApp Campaign",
        message: personalized,
        status: sent.status,
        link,
        error,
        sentBy: user.name,
      });
      results.push({
        patientId: t.patientId,
        patientName: t.patientName,
        phone: t.phone,
        message: personalized,
        status: sent.status,
        link,
        error,
      });
    }

    return Response.json({
      ok: true,
      cloudApi: whatsappApiConfigured(),
      total: results.length,
      sentCount: results.filter((r) => r.status === "sent").length,
      results,
    });
  } catch (e) {
    return handleError(e);
  }
}
