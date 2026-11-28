import { handleError, requirePermission } from "@/lib/auth";
import { getAllSettings } from "@/lib/settings";
import { getGoogleReviews, googleReviewsConfigured } from "@/lib/google-reviews";

export const dynamic = "force-dynamic";

/** Admin status check: is the Google connection working, and what does it return? `?refresh=1` bypasses the cache. */
export async function GET(req: Request) {
  try {
    await requirePermission("settings", "view");
    const { clinic } = await getAllSettings();
    const force = new URL(req.url).searchParams.get("refresh") === "1";
    const { data, error } = await getGoogleReviews(clinic, { force });
    return Response.json({ configured: googleReviewsConfigured(), data, error });
  } catch (e) {
    return handleError(e);
  }
}
