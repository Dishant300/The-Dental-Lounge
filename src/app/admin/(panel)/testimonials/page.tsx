"use client";

import Link from "next/link";
import { ExternalLink, Play, Star } from "lucide-react";
import { ResourcePage, type Row } from "@/components/admin/ResourcePage";
import { youtubeThumbnail } from "@/lib/youtube";

const SOURCES = ["Google", "YouTube", "Instagram", "Facebook", "Practo", "Justdial", "WhatsApp", "Patient"];

export default function TestimonialsAdminPage() {
  return (
    <ResourcePage
      resource="testimonials"
      module="settings"
      title="Reviews & Testimonials"
      subtitle="Import your Google reviews here: open your clinic on Google Maps, copy each review's name, stars, date and text, and paste the review's share link. Google reviews show on the website as Google review cards. Only 4★ and 5★ reviews are shown publicly."
      createLabel="Add Google Review"
      fixedFilters={{}}
      filters={[
        { key: "isActive", label: "Visibility", options: [{ value: "true", label: "Published" }, { value: "false", label: "Hidden" }] },
        { key: "source", label: "Source", options: SOURCES },
      ]}
      headerActions={<Link href="/#testimonials" target="_blank" className="btn-ghost"><ExternalLink size={15} /> View on website</Link>}
      fields={[
        { key: "patientName", label: "Reviewer Name", required: true, placeholder: "Name as shown on Google, e.g. Priya Sharma" },
        { key: "treatment", label: "Treatment (optional)", placeholder: "e.g. Root Canal" },
        {
          key: "link",
          label: "Review Link",
          span: 2,
          placeholder: "Google review share link (or a YouTube / Instagram / Facebook link)",
          render: (r: Row) =>
            r.link ? (
              <a href={String(r.link)} target="_blank" rel="noreferrer" className="flex min-w-[170px] items-center gap-2 text-[var(--p2)] hover:underline dark:text-[var(--p1)]">
                {r.youtubeId ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={youtubeThumbnail(String(r.youtubeId))} alt="" className="h-10 w-14 rounded-lg object-cover" />
                ) : <ExternalLink size={14} className="shrink-0" />}
                <span className="max-w-40 truncate text-xs">{String(r.link)}</span>
                {Boolean(r.youtubeId) && <Play size={12} className="shrink-0" />}
              </a>
            ) : <span className="text-xs text-slate-400">—</span>,
        },
        { key: "quote", label: "Review Text", type: "textarea", span: 2, placeholder: "Paste the review text exactly as written on Google", hideInTable: true },
        { key: "reviewDate", label: "Review Date", type: "date" },
        {
          key: "rating",
          label: "Rating",
          type: "select",
          options: [5, 4, 3, 2, 1].map((n) => ({ value: n, label: `${"★".repeat(n)} (${n})` })),
          default: 5,
          render: (r: Row) => (
            <span className="flex items-center gap-0.5 text-amber-400">
              {Array.from({ length: Number(r.rating) || 5 }).map((_, i) => <Star key={i} size={12} fill="currentColor" />)}
            </span>
          ),
        },
        { key: "source", label: "Source", type: "select", options: SOURCES, default: "Google", badge: true },
        { key: "sortOrder", label: "Display order", type: "number", default: 0 },
        { key: "isActive", label: "Published on website", type: "boolean", default: true },
      ]}
    />
  );
}
