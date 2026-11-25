"use client";

import Link from "next/link";
import { ExternalLink, Play } from "lucide-react";
import { ResourcePage, type Row } from "@/components/admin/ResourcePage";
import { youtubeThumbnail, extractYoutubeId } from "@/lib/youtube";

const CATEGORIES = ["General", "Prevention", "Children's Dentistry", "Root Canal", "Dental Implants", "Orthodontics", "Gum Health", "Aftercare", "Other"];

export default function PatientEducationAdminPage() {
  return (
    <ResourcePage
      resource="education"
      module="education"
      title="Patient Education"
      subtitle="Paste a YouTube link to add a staff-approved video. Active videos appear in the patient education library on the public website."
      createLabel="Add YouTube Video"
      fixedFilters={{}}
      filters={[
        { key: "isActive", label: "Visibility", options: [{ value: "true", label: "Published" }, { value: "false", label: "Hidden" }] },
        { key: "category", label: "Topic", options: CATEGORIES },
      ]}
      headerActions={<Link href="/education" target="_blank" className="btn-ghost"><ExternalLink size={15} /> View patient page</Link>}
      fields={[
        {
          key: "youtubeUrl",
          label: "YouTube Video",
          required: true,
          placeholder: "https://www.youtube.com/watch?v=…",
          render: (r: Row) => {
            const id = extractYoutubeId(r.youtubeUrl);
            return (
              <a href={String(r.youtubeUrl)} target="_blank" rel="noreferrer" className="flex min-w-[190px] items-center gap-2 text-[var(--p2)] hover:underline dark:text-[var(--p1)]">
                {id ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={youtubeThumbnail(id)} alt="" className="h-11 w-16 rounded-lg object-cover" />
                ) : <span className="grid h-11 w-16 place-items-center rounded-lg bg-slate-100 dark:bg-slate-800"><Play size={16} /></span>}
                <span className="max-w-40 truncate text-xs">{String(r.youtubeUrl)}</span>
              </a>
            );
          },
        },
        { key: "title", label: "Video Title", required: true, placeholder: "What patients can learn" },
        { key: "category", label: "Topic", type: "select", options: CATEGORIES, default: "General", badge: true },
        { key: "description", label: "Description", type: "textarea", span: 2, placeholder: "A short, patient-friendly summary" },
        { key: "audience", label: "Audience", type: "select", options: ["Everyone", "Adults", "Children", "Parents"], default: "Everyone" },
        { key: "isFeatured", label: "Featured", type: "boolean", default: false },
        { key: "sortOrder", label: "Display order", type: "number", default: 0 },
        { key: "isActive", label: "Published on patient website", type: "boolean", default: true },
      ]}
    />
  );
}
