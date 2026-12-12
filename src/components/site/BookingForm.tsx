"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarCheck, CheckCircle2, Loader2 } from "lucide-react";
import { indianWhatsAppNumber } from "@/lib/phone";

type Treatment = { id: number; name: string; category: string | null; price: number };

const SLOTS = ["10:00", "10:30", "11:00", "11:30", "12:00", "12:30", "13:00", "17:00", "17:30", "18:00", "18:30", "19:00", "19:30", "20:00", "20:30"];

export function BookingForm({ whatsapp }: { whatsapp?: string }) {
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [form, setForm] = useState({ name: "", phone: "", email: "", date: "", time: "", treatment: "Dental Consultation", notes: "" });
  const [status, setStatus] = useState<"idle" | "loading" | "done">("idle");
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ id: number; patientCode: string } | null>(null);

  useEffect(() => {
    fetch("/api/public/book").then((r) => r.json()).then((d) => setTreatments(d.treatments ?? [])).catch(() => {});
  }, []);

  const minDate = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setStatus("loading");
    const res = await fetch("/api/public/book", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Something went wrong");
      setStatus("idle");
      return;
    }
    setResult({ id: data.appointment.id, patientCode: data.patientCode });
    setStatus("done");
  }

  if (status === "done" && result) {
    const msg = encodeURIComponent(`Hi, I just booked an appointment (Ref #${result.id}) on ${form.date} at ${form.time} for ${form.treatment}. Name: ${form.name}`);
    return (
      <div className="card animate-fadeUp p-8 text-center">
        <div className="grad mx-auto grid h-16 w-16 place-items-center rounded-full text-white">
          <CheckCircle2 size={34} />
        </div>
        <h3 className="mt-4 text-2xl font-extrabold text-slate-900 dark:text-white">Appointment Requested!</h3>
        <p className="mt-2 text-slate-600 dark:text-slate-300">
          Thank you <b>{form.name}</b>. Your request for <b>{form.date}</b> at <b>{form.time}</b> has been received. Our team will confirm shortly on <b>{form.phone}</b>.
        </p>
        <p className="mt-3 text-sm text-slate-500">Reference: <span className="font-mono font-bold">#{result.id}</span> · Patient ID: <span className="font-mono font-bold">{result.patientCode}</span></p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {whatsapp && (
            <a className="btn-primary" href={`https://api.whatsapp.com/send?phone=${indianWhatsAppNumber(whatsapp)}&text=${msg}`} target="_blank" rel="noreferrer">
              Confirm on WhatsApp
            </a>
          )}
          <button className="btn-ghost" onClick={() => { setStatus("idle"); setForm({ ...form, date: "", time: "", notes: "" }); }}>
            Book another
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card animate-fadeUp space-y-4 p-6 sm:p-8">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Full Name *</label>
          <input className="input" required value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Your name" />
        </div>
        <div>
          <label className="label">Mobile Number *</label>
          <input className="input" required value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="10-digit mobile" />
        </div>
        <div>
          <label className="label">Email</label>
          <input className="input" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="you@example.com" />
        </div>
        <div>
          <label className="label">Treatment</label>
          <select className="input" value={form.treatment} onChange={(e) => set("treatment", e.target.value)}>
            {treatments.length === 0 && <option>Dental Consultation</option>}
            {treatments.map((t) => (
              <option key={t.id} value={t.name}>{t.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Preferred Date *</label>
          <input className="input" type="date" required min={minDate} value={form.date} onChange={(e) => set("date", e.target.value)} />
        </div>
        <div>
          <label className="label">Preferred Time *</label>
          <div className="grid grid-cols-3 gap-1.5 min-[400px]:grid-cols-4 sm:grid-cols-5">
            {SLOTS.map((s) => (
              <button
                type="button"
                key={s}
                onClick={() => set("time", s)}
                className={`rounded-lg border px-1 py-1.5 text-xs font-semibold transition ${form.time === s ? "grad border-transparent text-white" : "border-slate-200 bg-white text-slate-600 hover:border-[var(--p1)] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"}`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div>
        <label className="label">Notes / Concern</label>
        <textarea className="input" rows={3} value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Tell us about your concern (optional)" />
      </div>
      {error && <p className="rounded-xl bg-rose-50 px-4 py-2 text-sm font-medium text-rose-600 dark:bg-rose-950/40">{error}</p>}
      <button className="btn-primary w-full py-3 text-base" disabled={status === "loading" || !form.time}>
        {status === "loading" ? <Loader2 className="animate-spin" size={18} /> : <CalendarCheck size={18} />}
        {form.time ? `Request Appointment at ${form.time}` : "Select a time slot"}
      </button>
      <p className="text-center text-xs text-slate-500">We will confirm your appointment by call / WhatsApp. No payment required now.</p>
    </form>
  );
}
