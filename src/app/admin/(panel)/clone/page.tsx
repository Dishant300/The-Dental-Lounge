"use client";

import { useCallback, useEffect, useState } from "react";
import { CopyPlus, ExternalLink, Loader2, ShieldAlert, Rocket, KeyRound } from "lucide-react";
import { api, useAdmin } from "@/components/admin/context";
import { PageHeader, fmtDate } from "@/components/admin/ui";

type Clone = { siteId: string; name: string; url: string; adminUrl: string; createdAt: string; clinicName: string };
type Status = {
  configured: boolean;
  source: { siteName: string; repo: string; branch: string; team: string } | null;
  sourceError: string | null;
  clones: Clone[];
};

const EMPTY = { projectName: "", clinicName: "", doctor: "", phone: "", whatsapp: "", email: "", address: "", tagline: "" };

function slugify(v: string) {
  return v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 63);
}

export default function ClonePage() {
  const { user, toast } = useAdmin();
  const [status, setStatus] = useState<Status | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [slugTouched, setSlugTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<Clone | null>(null);

  const load = useCallback(async () => {
    try {
      setStatus(await api<Status>("/api/clone"));
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not load", "err");
    }
  }, [toast]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load
    if (user.isSuperAdmin) load();
  }, [user.isSuperAdmin, load]);

  if (!user.isSuperAdmin) {
    return (
      <div className="card mx-auto mt-10 max-w-lg p-8 text-center">
        <ShieldAlert className="mx-auto mb-3 text-rose-500" size={40} />
        <h1 className="text-lg font-black">Super Admin only</h1>
        <p className="mt-1 text-sm text-slate-500">Only the Super Admin can clone this project.</p>
      </div>
    );
  }

  const set = (k: keyof typeof EMPTY, v: string) => {
    setForm((f) => {
      const next = { ...f, [k]: v };
      if (k === "clinicName" && !slugTouched) next.projectName = slugify(v);
      return next;
    });
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!confirm(`Create a new Netlify project "${form.projectName}" for ${form.clinicName}?`)) return;
    setBusy(true);
    setCreated(null);
    try {
      const res = await api<{ clone: Clone }>("/api/clone", { method: "POST", json: form });
      setCreated(res.clone);
      setForm(EMPTY);
      setSlugTouched(false);
      toast("New project created. The first deploy is building now.");
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Clone failed", "err");
    } finally {
      setBusy(false);
    }
  }

  const field = (k: keyof typeof EMPTY, label: string, opts: { required?: boolean; type?: string; placeholder?: string; full?: boolean } = {}) => (
    <div className={opts.full ? "sm:col-span-2" : ""}>
      <label className="label">{label}{opts.required && " *"}</label>
      <input
        className="input"
        type={opts.type ?? "text"}
        required={opts.required}
        placeholder={opts.placeholder}
        value={form[k]}
        onChange={(e) => {
          if (k === "projectName") {
            setSlugTouched(true);
            set(k, e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
          } else set(k, e.target.value);
        }}
      />
    </div>
  );

  return (
    <div>
      <PageHeader title="Clone Project" subtitle="Create a new Netlify project with the same website, panel and features for another client." />

      {!status ? (
        <div className="card flex items-center gap-2 p-6 text-sm text-slate-500"><Loader2 className="animate-spin" size={16} /> Loading…</div>
      ) : !status.configured ? (
        <div className="card p-6">
          <div className="flex items-start gap-3">
            <KeyRound className="mt-0.5 shrink-0 text-amber-500" />
            <div className="text-sm">
              <p className="font-bold">Netlify access token needed</p>
              <p className="mt-1 text-slate-500">
                Cloning creates projects in your Netlify team, so it needs a Netlify personal access token saved as the
                environment variable <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">NETLIFY_CLONE_TOKEN</code> on this project.
                Create one under Netlify → User settings → Applications → Personal access tokens, add it to this project&apos;s
                environment variables, then redeploy.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <form onSubmit={submit} className="card space-y-4 p-5 lg:col-span-3">
            <h2 className="flex items-center gap-2 font-black"><CopyPlus size={18} /> New client project</h2>
            {status.sourceError && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">{status.sourceError}</p>}
            <div className="grid gap-4 sm:grid-cols-2">
              {field("clinicName", "Clinic name", { required: true, placeholder: "Smile Care Dental Clinic" })}
              <div>
                {field("projectName", "Netlify project name", { required: true, placeholder: "smile-care-dental" })}
                {form.projectName && <p className="mt-1 text-xs text-slate-500">https://{form.projectName}.netlify.app</p>}
              </div>
              {field("doctor", "Doctor name", { placeholder: "Dr. A. Sharma" })}
              {field("tagline", "Tagline")}
              {field("phone", "Phone", { type: "tel" })}
              {field("whatsapp", "WhatsApp number (with country code)", { type: "tel", placeholder: "919876543210" })}
              {field("email", "Clinic email", { type: "email" })}
              {field("address", "Address", { full: true })}
            </div>
            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
              <p className="font-bold">What gets cloned</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                <li>The same website, admin panel and all features. The new project deploys from the same code repository{status.source?.repo ? ` (${status.source.repo}, ${status.source.branch})` : ""}, so future updates reach every client.</li>
                <li>A new, separate database with default roles, treatments, medicines and consent forms. No patients, invoices or other data from this clinic are copied.</li>
                <li>Your Super Admin login works on the new project. Email and WhatsApp API keys are not copied, so set them up for the new client.</li>
              </ul>
            </div>
            <button className="btn-primary" disabled={busy || !form.projectName || !form.clinicName}>
              {busy ? <Loader2 className="animate-spin" size={16} /> : <Rocket size={16} />} {busy ? "Creating project…" : "Clone & Deploy"}
            </button>
            {created && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200">
                <p className="font-bold">“{created.name}” created</p>
                <p className="mt-0.5">The first deploy takes a few minutes. After that the site is live at:</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <a className="btn-ghost text-xs" href={created.url} target="_blank" rel="noreferrer"><ExternalLink size={14} /> {created.url}</a>
                  <a className="btn-ghost text-xs" href={created.adminUrl} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Netlify dashboard</a>
                </div>
              </div>
            )}
          </form>

          <div className="card p-5 lg:col-span-2">
            <h2 className="mb-3 font-black">Cloned projects</h2>
            {status.clones.length === 0 ? (
              <p className="text-sm text-slate-500">No clones yet.</p>
            ) : (
              <ul className="space-y-2">
                {status.clones.map((c) => (
                  <li key={c.siteId} className="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700">
                    <p className="font-bold">{c.clinicName || c.name}</p>
                    <p className="text-xs text-slate-500">{c.name} · {fmtDate(c.createdAt)}</p>
                    <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold">
                      <a className="inline-flex items-center gap-1 text-[var(--p2)]" href={c.url} target="_blank" rel="noreferrer"><ExternalLink size={12} /> Open site</a>
                      <a className="inline-flex items-center gap-1 text-[var(--p2)]" href={c.adminUrl} target="_blank" rel="noreferrer"><ExternalLink size={12} /> Netlify</a>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
