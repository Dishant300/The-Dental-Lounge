import type { MetadataRoute } from "next";
import { getAllSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  let name = "Dental Clinic";
  let startUrl = "/";
  try {
    const { clinic } = await getAllSettings();
    name = clinic.name || name;
    if (clinic.websiteMode === "panel-only") startUrl = "/admin/login";
  } catch {}
  return {
    id: "/",
    name: `${name} Clinic App`,
    short_name: name.length > 18 ? `${name.slice(0, 16)}…` : name,
    description: "Appointments, patient education and clinic services.",
    start_url: startUrl,
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait",
    background_color: "#f8fafc",
    theme_color: "#154f9c",
    categories: ["medical", "health", "lifestyle"],
    icons: [
      { src: "/logo.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/logo.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
