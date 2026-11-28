"use client";

import { use, useEffect, useState } from "react";
import Image from "next/image";
import { CheckCircle2, FileSignature } from "lucide-react";
import { SignaturePad } from "@/components/SignaturePad";
import { ModeToggle } from "@/components/ThemeSwitcher";

type Consent = { id: number; title: string; content: string; status: string; signedBy: string | null; signedAt: string | null; signature: string | null };

export default function ConsentSignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<{ clinic?: { name: string; doctor: string; doctorDegree: string; doctorTitle: string; address: string }; consent: Consent; patient: { name: string; code: string } | null } | null>(null);
  const [sig, setSig] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [witness, setWitness] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = () => fetch(`/api/public/consent/${id}`).then((r) => r.json()).then((d) => { setData(d); if (d.patient) setName(d.patient.name); });
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit() {
    setErr("");
    if (!sig || !name || !agree) return setErr("Please tick the agreement, enter your name and sign.");
    setBusy(true);
    const r = await fetch(`/api/public/consent/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ signature: sig, signedBy: name, witness }) });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) return setErr(d.error || "Failed");
    load();
  }

  if (!data) return <div className="grid min-h-screen place-items-center">Loading…</div>;
  if (!data.consent) return <div className="grid min-h-screen place-items-center">Consent form not found.</div>;
  const c = data.consent;

  return (
    <div className="min-h-screen bg-slate-50 py-10 dark:bg-slate-950">
      <div className="mx-auto max-w-3xl px-4">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Image unoptimized src="/api/logo" alt="logo" width={52} height={52} className="h-13 w-13 rounded-xl bg-white object-contain p-0.5" />
            <div>
              <p className="font-extrabold text-slate-900 dark:text-white">{data.clinic?.name ?? "Clinic"}</p>
              <p className="text-xs text-slate-500">{data.clinic?.doctor}{data.clinic?.doctorDegree ? ` · ${data.clinic.doctorDegree}` : ""}{data.clinic?.doctorTitle ? ` · ${data.clinic.doctorTitle}` : ""}</p>
            </div>
          </div>
          <div className="no-print flex gap-2">
            <ModeToggle />
            <button onClick={() => window.print()} className="btn-ghost">Print</button>
          </div>
        </div>
        <div className="card p-8">
          <div className="grad -mx-8 -mt-8 mb-6 rounded-t-2xl px-8 py-5 text-white">
            <h1 className="flex items-center gap-2 text-2xl font-black"><FileSignature /> {c.title}</h1>
            {data.patient && <p className="text-sm text-white/80">Patient: {data.patient.name} · {data.patient.code}</p>}
          </div>
          <div className="space-y-3">
            {c.content.split(/\n{2,}/).map((block, index) => {
              const lines = block.split("\n");
              const first = lines[0]?.trim() ?? "";
              const isHeading = first.length > 2 && first.length < 90 && first === first.toUpperCase() && /[A-Z]/.test(first);
              return isHeading ? (
                <section key={index} className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-800/50">
                  <h2 className="text-sm font-black uppercase tracking-wide text-[var(--p2)] dark:text-[var(--p1)]">{first}</h2>
                  {lines.length > 1 && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700 dark:text-slate-200">{lines.slice(1).join("\n")}</p>}
                </section>
              ) : (
                <p key={index} className="whitespace-pre-wrap text-sm leading-6 text-slate-700 dark:text-slate-200">{block}</p>
              );
            })}
          </div>

          {c.status === "signed" ? (
            <div className="mt-8 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 dark:border-emerald-900 dark:bg-emerald-950/30">
              <p className="flex items-center gap-2 font-bold text-emerald-700 dark:text-emerald-300"><CheckCircle2 /> Signed by {c.signedBy} on {new Date(c.signedAt!).toLocaleString("en-IN")}</p>
              {c.signature && <Image src={c.signature} alt="signature" width={320} height={120} unoptimized className="mt-3 h-24 rounded-lg bg-white object-contain p-2" />}
            </div>
          ) : (
            <div className="no-print mt-8 space-y-4 border-t border-dashed pt-6 dark:border-slate-700">
              <label className="flex items-start gap-3 text-sm font-medium">
                <input type="checkbox" className="mt-1 h-4 w-4" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                I have read and understood the above. All my questions were answered and I voluntarily give my consent.
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label className="label">Patient / Guardian Name *</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
                <div><label className="label">Witness (optional)</label><input className="input" value={witness} onChange={(e) => setWitness(e.target.value)} /></div>
              </div>
              <div><label className="label">Signature *</label><SignaturePad onChange={setSig} /></div>
              {err && <p className="text-sm font-semibold text-rose-500">{err}</p>}
              <button className="btn-primary w-full py-3" disabled={busy} onClick={submit}>{busy ? "Saving…" : "Sign & Submit Consent"}</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
