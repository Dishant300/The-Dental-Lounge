import { asc, desc, eq } from "drizzle-orm";
import { BookOpen, HeartPulse, Sparkles } from "lucide-react";
import { db } from "@/db";
import { educationVideos } from "@/db/schema";
import { Navbar } from "@/components/site/Navbar";
import { Footer } from "@/components/site/Footer";
import { EducationLibrary } from "@/components/site/EducationLibrary";
import { redirect } from "next/navigation";
import { getAllSettings, isWebsiteEnabled } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function EducationPage() {
  const [{ clinic }, videos] = await Promise.all([
    getAllSettings(),
    db.select({
      id: educationVideos.id,
      title: educationVideos.title,
      category: educationVideos.category,
      description: educationVideos.description,
      youtubeId: educationVideos.youtubeId,
      audience: educationVideos.audience,
      isFeatured: educationVideos.isFeatured,
    }).from(educationVideos).where(eq(educationVideos.isActive, true)).orderBy(desc(educationVideos.isFeatured), asc(educationVideos.sortOrder), desc(educationVideos.createdAt)),
  ]);
  if (!isWebsiteEnabled(clinic)) redirect("/admin/login");

  return (
    <div className="min-h-screen" data-site-design={clinic.websiteDesign}>
      <Navbar clinicName={clinic.name} />
      <section className="relative overflow-hidden py-12 sm:py-16">
        <div className="grad-soft absolute inset-0" />
        <div className="grad absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-15 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <span className="grad inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white"><Sparkles size={14} /> Learn &amp; Smile</span>
          <h1 className="mt-4 flex items-center gap-3 text-3xl font-black text-slate-900 sm:text-5xl dark:text-white"><BookOpen className="shrink-0 text-[var(--p1)]" /> Patient Education</h1>
          <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-300">Helpful videos selected by your dental team at {clinic.name}. Learn about treatments, prevention and caring for your smile.</p>
          <div className="mt-4 flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400"><HeartPulse size={15} className="mt-0.5 shrink-0 text-[var(--p1)]" /> Educational information does not replace a personal consultation with {clinic.doctor}{clinic.doctorDegree ? ` · ${clinic.doctorDegree}` : ""}.</div>
        </div>
      </section>
      <EducationLibrary videos={videos} />
      <Footer clinic={clinic} />
    </div>
  );
}
