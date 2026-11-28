import { ExternalLink, PenLine, Play, Quote, Star } from "lucide-react";
import type { GoogleReviewsData } from "@/lib/google-reviews";
import { youtubeEmbed } from "@/lib/youtube";

export type PublicTestimonial = {
  id: number;
  patientName: string;
  treatment: string | null;
  rating: number;
  quote: string | null;
  link: string | null;
  youtubeId: string | null;
  source: string | null;
  reviewDate?: string | null;
};

type ReviewCard = { key: string; author: string; authorUrl?: string; authorPhoto?: string; rating: number; text: string; when: string };

const MIN_RATING = 4;
/** How many Google reviews are showcased on the homepage. */
const TOP_REVIEWS = 5;

function relativeDate(iso: string) {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (days < 1) return "today";
  if (days < 7) return days === 1 ? "a day ago" : `${days} days ago`;
  if (days < 30) return Math.floor(days / 7) === 1 ? "a week ago" : `${Math.floor(days / 7)} weeks ago`;
  if (days < 365) return Math.floor(days / 30) <= 1 ? "a month ago" : `${Math.floor(days / 30)} months ago`;
  return Math.floor(days / 365) === 1 ? "a year ago" : `${Math.floor(days / 365)} years ago`;
}

function isGoogleTestimonial(t: PublicTestimonial) {
  if (t.youtubeId) return false;
  if ((t.source ?? "").toLowerCase() === "google") return true;
  return Boolean(t.link && /google\.|g\.page|goo\.gl/i.test(t.link));
}

function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const full = Math.round(value);
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} size={size} className={i < full ? "text-amber-400" : "text-slate-300 dark:text-slate-600"} fill="currentColor" />
      ))}
    </span>
  );
}

function GoogleG({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function linkLabel(t: PublicTestimonial) {
  const host = (() => {
    try {
      return new URL(t.link!).hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  })();
  if (/google\.|g\.page|goo\.gl/.test(host)) return "Read on Google";
  if (/instagram/.test(host)) return "View on Instagram";
  if (/facebook|fb\./.test(host)) return "View on Facebook";
  if (t.source && t.source !== "Patient") return `View on ${t.source}`;
  return "View testimonial";
}

export function Reviews({ clinicName, google, testimonials, reviewUrl }: { clinicName: string; google: GoogleReviewsData | null; testimonials: PublicTestimonial[]; reviewUrl: string }) {
  const shown = testimonials.filter((t) => t.rating >= MIN_RATING);
  const videos = shown.filter((t) => t.youtubeId);
  const googleImported = shown.filter(isGoogleTestimonial);
  const written = shown.filter((t) => !t.youtubeId && !isGoogleTestimonial(t));

  // Imported Google reviews first (admin-curated order), then any extra live ones from Google not already imported.
  const importedNames = new Set(googleImported.map((t) => t.patientName.trim().toLowerCase()));
  const googleCards: ReviewCard[] = [
    ...googleImported
      .filter((t) => t.quote?.trim())
      .map((t) => ({ key: `t-${t.id}`, author: t.patientName, authorUrl: t.link ?? undefined, rating: t.rating, text: t.quote!.trim(), when: t.reviewDate ? relativeDate(t.reviewDate) : ""})),
    ...(google?.reviews ?? [])
      .filter((r) => r.rating >= MIN_RATING && !importedNames.has(r.author.trim().toLowerCase()))
      .map((r, i) => ({ key: `g-${i}`, author: r.author, authorUrl: r.authorUrl, authorPhoto: r.authorPhoto, rating: r.rating, text: r.text, when: r.relativeTime})),
  ]
    // Top reviews: highest rating first; ties keep the admin-curated order (newest first by default).
    .map((c, i) => ({ c, i }))
    .sort((a, b) => b.c.rating - a.c.rating || a.i - b.i)
    .map(({ c }) => c)
    .slice(0, TOP_REVIEWS);
  const hasGoogle = Boolean(googleCards.length || google?.rating);
  if (!hasGoogle && !testimonials.length && !reviewUrl) return null;

  return (
    <section id="testimonials" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-20 sm:px-6">
      <div className="text-center">
        <p className="grad-text text-sm font-bold uppercase tracking-widest">Patient Reviews</p>
        <h2 className="mt-2 text-3xl font-black text-slate-900 sm:text-4xl dark:text-white">What Our Patients Say</h2>
        <p className="mx-auto mt-3 max-w-2xl text-slate-600 dark:text-slate-300">Real experiences from patients of {clinicName}.</p>
      </div>

      {/* GOOGLE SUMMARY */}
      {(hasGoogle || reviewUrl) && (
        <div className="card mx-auto mt-10 flex max-w-3xl flex-col items-center justify-between gap-4 p-5 sm:flex-row sm:p-6">
          <div className="flex items-center gap-4">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-white shadow ring-1 ring-slate-200 dark:ring-slate-700"><GoogleG size={30} /></div>
            {google?.rating ? (
              <div>
                <p className="flex items-center gap-2 text-3xl font-black text-slate-900 dark:text-white">
                  {google.rating.toFixed(1)} <Stars value={google.rating} size={18} />
                </p>
                <p className="text-sm text-slate-500">Based on {google.total} Google review{google.total === 1 ? "" : "s"}</p>
              </div>
            ) : (
              <div>
                <p className="text-lg font-bold text-slate-900 dark:text-white">Visited us recently?</p>
                <p className="text-sm text-slate-500">Share your experience on Google</p>
              </div>
            )}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {reviewUrl && (
              <a href={reviewUrl} target="_blank" rel="noreferrer" className="btn-primary">
                <PenLine size={16} /> Write a Review
              </a>
            )}
            {google?.mapsUrl && (
              <a href={google.mapsUrl} target="_blank" rel="noreferrer" className="btn-ghost">
                <ExternalLink size={16} /> All Reviews
              </a>
            )}
          </div>
        </div>
      )}

      {/* GOOGLE REVIEWS */}
      {googleCards.length > 0 && (
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {googleCards.map((r) => (
            <figure key={r.key} className="card flex flex-col p-6">
              <div className="flex items-center gap-3">
                {r.authorPhoto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.authorPhoto} alt="" referrerPolicy="no-referrer" className="h-11 w-11 rounded-full object-cover" loading="lazy" />
                ) : (
                  <span className="grad grid h-11 w-11 place-items-center rounded-full font-bold text-white">{r.author.charAt(0).toUpperCase()}</span>
                )}
                <div className="min-w-0 flex-1">
                  <figcaption className="truncate font-bold text-slate-900 dark:text-white">{r.author}</figcaption>
                  {r.when && <p className="text-xs text-slate-500">{r.when}</p>}
                </div>
                <GoogleG />
              </div>
              <div className="mt-3"><Stars value={r.rating} /></div>
              <blockquote className="mt-3 line-clamp-[8] whitespace-pre-line text-sm text-slate-600 dark:text-slate-300">{r.text}</blockquote>
              {r.authorUrl && (
                <a href={r.authorUrl} target="_blank" rel="noreferrer nofollow" className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-bold text-[var(--p2)] hover:underline dark:text-[var(--p1)]">
                  <GoogleG size={14} /> Read on Google <ExternalLink size={13} />
                </a>
              )}
            </figure>
          ))}
        </div>
      )}

      {/* VIDEO TESTIMONIALS */}
      {videos.length > 0 && (
        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {videos.map((t) => (
            <div key={t.id} className="card overflow-hidden">
              <div className="relative aspect-video bg-slate-900">
                <iframe
                  src={youtubeEmbed(t.youtubeId!)}
                  title={`Video testimonial from ${t.patientName}`}
                  className="absolute inset-0 h-full w-full"
                  loading="lazy"
                  allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-slate-900 dark:text-white">{t.patientName}</p>
                  <Stars value={t.rating} />
                </div>
                {t.treatment && <p className="text-xs font-semibold text-[var(--p2)] dark:text-[var(--p1)]">{t.treatment}</p>}
                {t.quote && <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">&ldquo;{t.quote}&rdquo;</p>}
                <p className="mt-2 inline-flex items-center gap-1 text-xs text-slate-400"><Play size={12} /> Video testimonial</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* LINKED / WRITTEN TESTIMONIALS */}
      {written.length > 0 && (
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {written.map((t) => (
            <figure key={t.id} className="card relative flex flex-col p-6">
              <Quote className="absolute right-5 top-5 text-[var(--p1)] opacity-20" size={36} />
              <Stars value={t.rating} />
              {t.quote && <blockquote className="mt-3 whitespace-pre-line text-sm text-slate-600 dark:text-slate-300">&ldquo;{t.quote}&rdquo;</blockquote>}
              <figcaption className="mt-auto pt-4">
                <p className="font-bold text-slate-900 dark:text-white">{t.patientName}</p>
                {t.treatment && <p className="text-xs font-semibold text-[var(--p2)] dark:text-[var(--p1)]">{t.treatment}</p>}
                {t.link && (
                  <a href={t.link} target="_blank" rel="noreferrer nofollow" className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-[var(--p2)] hover:underline dark:text-[var(--p1)]">
                    {/google/i.test(linkLabel(t)) && <GoogleG size={14} />} {linkLabel(t)} <ExternalLink size={13} />
                  </a>
                )}
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      {hasGoogle && <p className="mt-6 text-center text-xs text-slate-400">Google reviews are shown as published on Google Maps.</p>}
    </section>
  );
}
