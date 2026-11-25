import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { DEFAULT_CLINIC, type ClinicInfo } from "@/lib/notify";
import { DEFAULT_THEME } from "@/lib/themes";
import { ensureSeed } from "@/lib/seed";
import { upgradeLegacyTemplates } from "@/lib/message-templates";

export function isWebsiteEnabled(clinic: ClinicInfo) {
  return clinic.websiteMode !== "panel-only";
}

export async function getAllSettings(): Promise<{ clinic: ClinicInfo; theme: typeof DEFAULT_THEME }> {
  await ensureSeed();
  const rows = await db.select().from(settings).where(inArray(settings.key, ["clinic", "theme"]));
  const map: Record<string, unknown> = {};
  rows.forEach((r) => (map[r.key] = r.value));
  return {
    clinic: upgradeLegacyTemplates({ ...DEFAULT_CLINIC, ...((map.clinic as object) ?? {}) }),
    theme: { ...DEFAULT_THEME, ...((map.theme as object) ?? {}) },
  };
}
