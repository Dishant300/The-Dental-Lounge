"use client";

import { useMemo, useState } from "react";
import { BookOpen, ExternalLink, Play, Search, Sparkles } from "lucide-react";
import { youtubeEmbed, youtubeThumbnail } from "@/lib/youtube";

type Video = {
  id: number;
  title: string;
  category: string | null;
  description: string | null;
  youtubeId: string;
  audience: string | null;
  isFeatured: boolean;
};

export function EducationLibrary({ videos }: { videos: Video[] }) {
  const [selected, setSelected] = useState<Video | null>(videos[0] ?? null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All topics");
  const categories = useMemo(
    () => ["All topics", ...Array.from(new Set(videos.map((v) => v.category?.trim()).filter((x): x is string => Boolean(x))))].sort((a, b) => a.localeCompare(b)),
    [videos],
  );
  const filtered = useMemo(() => videos.filter((v) => {
    const term = query.trim().toLowerCase();
    const matchText = !term || `${v.title} ${v.description ?? ""} ${v.category ?? ""} ${v.audience ?? ""}`.toLowerCase().includes(term);
    return matchText && (category === "All topics" || v.category === category);
  }), [videos, query, category]);

  return (
    <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1.4fr_0.9fr]">
      <section className="min-w-0">
        {selected ? (
          <div className="card overflow-hidden">
            <div className="aspect-video bg-slate-950">
              <iframe
                key={selected.youtubeId}
                src={youtubeEmbed(selected.youtubeId)}
                title={selected.title}
                className="h-full w-full border-0"
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
            <div className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge grad-soft text-slate-700 dark:text-slate-200">{selected.category || "Patient Education"}</span>
                {selected.audience && <span className="badge bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">For {selected.audience}</span>}
              </div>
              <h2 className="mt-3 text-2xl font-black text-slate-900 dark:text-white">{selected.title}</h2>
              {selected.description && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600 dark:text-slate-300">{selected.description}</p>}
              <a href={`https://www.youtube.com/watch?v=${encodeURIComponent(selected.youtubeId)}`} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[var(--p2)] dark:text-[var(--p1)]">
                <ExternalLink size={17} /> Watch on YouTube
              </a>
            </div>
          </div>
        ) : (
          <div className="card grid min-h-72 place-items-center p-8 text-center">
            <div><div className="grad mx-auto grid h-14 w-14 place-items-center rounded-2xl text-white"><BookOpen /></div><h2 className="mt-4 text-xl font-bold">Videos coming soon</h2><p className="mt-2 max-w-sm text-sm text-slate-500">Our team is preparing helpful dental-care videos for you. Please check back soon or ask us at your next visit.</p></div>
          </div>
        )}
        <div className="mt-5 flex gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-100">
          <Sparkles size={18} className="mt-0.5 shrink-0" />
          <p>These videos are for general education. Please follow the personalised advice given by your dentist for diagnosis and treatment.</p>
        </div>
      </section>

      <aside className="min-w-0">
        <div className="mb-3 flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
          <Search size={17} className="shrink-0 text-slate-400" />
          <input className="w-full bg-transparent text-sm outline-none" aria-label="Search education videos" placeholder="Search videos…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select className="input mb-3" aria-label="Filter by topic" value={category} onChange={(e) => setCategory(e.target.value)}>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
        <div className="max-h-[680px] space-y-2 overflow-y-auto pr-1">
          {filtered.map((v) => (
            <button key={v.id} onClick={() => setSelected(v)} className={`card flex w-full gap-3 overflow-hidden p-2.5 text-left transition hover:-translate-y-0.5 hover:shadow-lg ${selected?.id === v.id ? "ring-2 ring-[var(--p1)]" : ""}`}>
              <span className="relative block aspect-video w-36 shrink-0 overflow-hidden rounded-xl bg-slate-200 dark:bg-slate-800">
                {/* External YouTube thumbnails don't require Next image configuration. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={youtubeThumbnail(v.youtubeId)} alt="" loading="lazy" className="h-full w-full object-cover" />
                <span className="absolute inset-0 grid place-items-center bg-slate-950/15 text-white"><span className="grid h-9 w-9 place-items-center rounded-full bg-rose-600 shadow"><Play size={16} fill="currentColor" /></span></span>
                {v.isFeatured && <span className="absolute left-1 top-1 rounded-full bg-amber-400 px-2 py-0.5 text-[9px] font-black uppercase text-amber-950">Featured</span>}
              </span>
              <span className="min-w-0 flex-1 py-1">
                <span className="line-clamp-2 block text-sm font-bold text-slate-900 dark:text-white">{v.title}</span>
                <span className="mt-1 block text-xs font-semibold text-[var(--p2)] dark:text-[var(--p1)]">{v.category || "Dental Care"}</span>
                {v.description && <span className="mt-1 line-clamp-2 block text-xs text-slate-500">{v.description}</span>}
              </span>
            </button>
          ))}
          {videos.length > 0 && filtered.length === 0 && <p className="card p-5 text-center text-sm text-slate-500">No videos match this search.</p>}
        </div>
      </aside>
    </div>
  );
}
