import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { educationVideos } from "@/db/schema";
import { getAllSettings, isWebsiteEnabled } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET() {
  const { clinic } = await getAllSettings();
  if (!isWebsiteEnabled(clinic)) return Response.json({ error: "The public website is disabled for this clinic" }, { status: 404 });
  const videos = await db
    .select({
      id: educationVideos.id,
      title: educationVideos.title,
      category: educationVideos.category,
      description: educationVideos.description,
      youtubeId: educationVideos.youtubeId,
      audience: educationVideos.audience,
      isFeatured: educationVideos.isFeatured,
    })
    .from(educationVideos)
    .where(eq(educationVideos.isActive, true))
    .orderBy(desc(educationVideos.isFeatured), asc(educationVideos.sortOrder), desc(educationVideos.createdAt));
  return Response.json({ videos });
}
