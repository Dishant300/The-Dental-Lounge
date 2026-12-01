"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, ClipboardList, ClipboardPaste, Copy, List, MessageCircle, MoreVertical, Pencil, Plus, Scissors, Search, Trash2, Users, XCircle } from "lucide-react";
import { api, useAdmin } from "@/components/admin/context";
import { ResourcePage, type Row } from "@/components/admin/ResourcePage";
import { SendNotification } from "@/components/admin/SendNotification";
import { PatientLookupModal } from "@/components/admin/PatientLookupModal";
import { PatientSearchField } from "@/components/admin/PatientSearchField";
import { DentistSelect } from "@/components/admin/DentistSelect";
import { Badge, Modal, PageHeader } from "@/components/admin/ui";
import { addDays, todayStr } from "@/lib/utils";
import { closeAppointmentWhatsApp, reserveAppointmentWhatsApp, sendAppointmentWhatsApp, type AppointmentMessagePurpose, type WhatsAppReservation } from "@/components/admin/appointment-whatsapp";

const SLOTS = ["10:00", "10:30", "11:00", "11:30", "12:00", "12:30", "13:00", "17:00", "17:30", "18:00", "18:30", "19:00", "19:30", "20:00", "20:30"];
const VIEWS = [1, 3, 5, 7, 15] as const;
const STATUSES = ["pending", "confirmed", "completed", "cancelled", "no-show"];
const WDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
type View = (typeof VIEWS)[number];

const dstr = (d: Date) => todayStr(d);
const pretty = (s: string) => new Date(s + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
const statusStyle: Record<string, string> = {
  pending: "border-amber-400 bg-amber-50 dark:bg-amber-950/40",
  confirmed: "border-sky-400 bg-sky-50 dark:bg-sky-950/40",
  completed: "border-emerald-400 bg-emerald-50 dark:bg-emerald-950/40",
  cancelled: "border-rose-300 bg-rose-50 opacity-60 dark:bg-rose-950/30",
  "no-show": "border-slate-300 bg-slate-50 opacity-60 dark:bg-slate-800/60",
};

type ModalState = { row: Row | null; form: Record<string, string> } | null;

export default function AppointmentsPage() {
  const { can, toast, clinic, openWhatsAppModal } = useAdmin();
  const router = useRouter();
  const [patientLookupOpen, setPatientLookupOpen] = useState(false);
  const [patientLookupTarget, setPatientLookupTarget] = useState<"appointment" | "profile">("profile");
  const [tab, setTab] = useState<"calendar" | "list">("calendar");
  const [view, setView] = useState<View>(7);
  const [anchor, setAnchor] = useState<Date>(() => new Date());
  const [appts, setAppts] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [treatments, setTreatments] = useState<{ id: number; name: string }[]>([]);
  const [dragId, setDragId] = useState<number | null>(null);
  const [hover, setHover] = useState<string | null>(null); // "date|time" or "date|__day"
  const [modal, setModal] = useState<ModalState>(null);
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number; appt?: Row; slot?: { date: string; time: string } } | null>(null);
  const [clip, setClip] = useState<{ appt: Row; cut: boolean } | null>(null);
  const openEmr = (id: number) => router.push(`/admin/emr?appointment=${id}`);

  // Phones get the 1-day view by default so slots are readable without sideways scrolling.
  useEffect(() => {
    const initial: View = window.matchMedia("(max-width: 639px)").matches ? 1 : window.matchMedia("(max-width: 1023px)").matches ? 3 : 7;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- pick a viewport-appropriate default after hydration
    setView(initial);
  }, []);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("click", close);
    window.addEventListener("resize", close);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("resize", close);
      window.removeEventListener("keydown", key);
    };
  }, [menu]);

  const start = anchor;
  const end = useMemo(() => addDays(anchor, view - 1), [anchor, view]);
  const rangeFrom = dstr(start);
  const rangeTo = dstr(end);
  const daysArr = useMemo(() => Array.from({ length: view }, (_, i) => addDays(anchor, i)), [anchor, view]);
  const isDayView = view === 1;

  const refresh = useCallback(() => {
    setLoading(true);
    api<{ data: Row[] }>(`/api/appointments?from=${rangeFrom}&to=${rangeTo}&limit=500`)
      .then((d) => setAppts(d.data))
      .catch((e) => toast(e.message, "err"))
      .finally(() => setLoading(false));
  }, [rangeFrom, rangeTo, toast]);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    api<{ data: Row[] }>("/api/treatments?limit=200").then((d) => setTreatments(d.data.map((t) => ({ id: t.id, name: String(t.name) })))).catch(() => {});
  }, []);

  const visible = useMemo(() => (statusFilter ? appts.filter((a) => a.status === statusFilter) : appts), [appts, statusFilter]);
  const inSlot = (date: string, time: string) => visible.filter((a) => a.date === date && a.time === time);

  const openCreate = (date?: string, time?: string) =>
    setModal({
      row: null,
      form: {
        date: date ?? todayStr(),
        time: time ?? SLOTS[0],
        patientId: "",
        patientName: "",
        phone: "",
        email: "",
        treatmentType: "Dental Consultation",
        status: "confirmed",
        source: "walk-in",
        notes: "",
        dentist: clinic.doctor,
      },
    });
  const openPatientLookup = (target: "appointment" | "profile") => {
    setPatientLookupTarget(target);
    setPatientLookupOpen(true);
  };
  const choosePatient = (p: { id: number; firstName: string; lastName?: string | null; phone?: string | null; email?: string | null }) => {
    if (patientLookupTarget === "profile") {
      router.push(`/admin/patients/${p.id}`);
      return;
    }
    setModal((m) => m ? { ...m, form: { ...m.form, patientId: String(p.id), patientName: `${p.firstName} ${p.lastName ?? ""}`.trim(), phone: p.phone ?? "", email: p.email ?? "" } } : m);
  };
  const openEdit = (a: Row) =>
    setModal({
      row: a,
      form: {
        date: String(a.date),
        time: String(a.time),
        patientId: String(a.patientId ?? ""),
        patientName: String(a.patientName ?? ""),
        phone: String(a.phone ?? ""),
        email: String(a.email ?? ""),
        treatmentType: String(a.treatmentType ?? ""),
        status: String(a.status),
        source: String(a.source ?? "walk-in"),
        notes: String(a.notes ?? ""),
        dentist: String(a.dentist ?? clinic.doctor),
      },
    });

  async function save(e: React.FormEvent) {
    if (!modal) return;
    e.preventDefault();
    const purpose: AppointmentMessagePurpose | null = !modal.row
      ? "scheduled"
      : modal.form.status !== String(modal.row.status)
        ? "status"
        : modal.form.date !== String(modal.row.date) || modal.form.time !== String(modal.row.time)
          ? "rescheduled"
          : null;
    const reservation = purpose ? reserveAppointmentWhatsApp(modal.form.phone, clinic.doctorWhatsapp || clinic.whatsapp, purpose) : null;
    setBusy(true);
    try {
      const saved = modal.row
        ? await api<{ id: number }>(`/api/appointments/${modal.row.id}`, { method: "PUT", json: { ...modal.form, isRead: true } })
        : await api<{ id: number }>("/api/appointments", { method: "POST", json: { ...modal.form, isRead: true } });
      if (purpose && reservation) await sendAppointmentWhatsApp(saved.id, purpose, reservation, toast, openWhatsAppModal);
      toast(modal.row ? "Appointment updated" : "Appointment created");
      setModal(null);
      refresh();
    } catch (err) {
      if (reservation) closeAppointmentWhatsApp(reservation);
      toast((err as Error).message, "err");
    } finally {
      setBusy(false);
    }
  }

  async function removeDirect(id: number) {
    try {
      await api(`/api/appointments/${id}`, { method: "DELETE" });
      toast("Appointment deleted");
      refresh();
    } catch (err) {
      toast((err as Error).message, "err");
    }
  }

  async function quickStatus(id: number, status: string) {
    const appt = appts.find((a) => a.id === id);
    const reservation = reserveAppointmentWhatsApp(String(appt?.phone ?? ""), clinic.doctorWhatsapp || clinic.whatsapp, "status");
    try {
      await api(`/api/appointments/${id}`, { method: "PUT", json: { status, isRead: true } });
      await sendAppointmentWhatsApp(id, "status", reservation, toast, openWhatsAppModal);
      toast(`Marked ${status}`);
      refresh();
    } catch (err) {
      closeAppointmentWhatsApp(reservation);
      toast((err as Error).message, "err");
    }
  }

  async function reschedule(id: number, date: string, time?: string) {
    const appt = appts.find((a) => a.id === id);
    const reservation = reserveAppointmentWhatsApp(String(appt?.phone ?? ""), clinic.doctorWhatsapp || clinic.whatsapp, "rescheduled");
    try {
      await api(`/api/appointments/${id}`, { method: "PUT", json: { date, ...(time ? { time } : {}), isRead: true } });
      await sendAppointmentWhatsApp(id, "rescheduled", reservation, toast, openWhatsAppModal);
      toast(`Moved to ${pretty(date)}${time ? ` ${time}` : ""}`);
      refresh();
    } catch (err) {
      closeAppointmentWhatsApp(reservation);
      toast((err as Error).message, "err");
    }
  }

  async function paste(date: string, time: string) {
    if (!clip) return;
    const a = clip.appt;
    const purpose: AppointmentMessagePurpose = clip.cut ? "rescheduled" : "scheduled";
    const reservation = reserveAppointmentWhatsApp(String(a.phone ?? ""), clinic.doctorWhatsapp || clinic.whatsapp, purpose);
    try {
      let appointmentId = a.id;
      if (clip.cut) {
        await api(`/api/appointments/${a.id}`, { method: "PUT", json: { date, time, isRead: true } });
        setClip(null);
        toast(`Moved ${String(a.patientName)} to ${pretty(date)} ${time}`);
      } else {
        const created = await api<{ id: number }>("/api/appointments", {
          method: "POST",
          json: { patientId: a.patientId, patientName: a.patientName, phone: a.phone, email: a.email, dentist: clinic.doctor, treatmentType: a.treatmentType, notes: a.notes, source: "walk-in", status: "confirmed", date, time, isRead: true },
        });
        appointmentId = created.id;
        toast(`Pasted ${String(a.patientName)} on ${pretty(date)} ${time}`);
      }
      await sendAppointmentWhatsApp(appointmentId, purpose, reservation, toast, openWhatsAppModal);
      refresh();
    } catch (err) {
      closeAppointmentWhatsApp(reservation);
      toast((err as Error).message, "err");
    }
  }

  const mi = (label: string, icon: React.ReactNode, fn: () => void, opts: { danger?: boolean; disabled?: boolean } = {}) => (
    <button
      key={label}
      role="menuitem"
      disabled={opts.disabled}
      onClick={() => { setMenu(null); fn(); }}
      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${opts.danger ? "text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30" : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"}`}
    >
      {icon} {label}
    </button>
  );

  function onDropSlot(e: React.DragEvent, date: string, time: string) {
    e.preventDefault();
    e.stopPropagation();
    setHover(null);
    const id = Number(e.dataTransfer.getData("text/plain") || dragId);
    setDragId(null);
    if (!id) return;
    const a = appts.find((x) => x.id === id);
    if (!a) return;
    if (a.date === date && a.time === time) return;
    reschedule(id, date, time);
  }
  function onDropDay(e: React.DragEvent, date: string) {
    e.preventDefault();
    e.stopPropagation();
    setHover(null);
    const id = Number(e.dataTransfer.getData("text/plain") || dragId);
    setDragId(null);
    if (!id) return;
    const a = appts.find((x) => x.id === id);
    if (!a || a.date === date) return;
    reschedule(id, date);
  }

  const slotCell = (ds: string, t: string) => {
    const cells = inSlot(ds, t);
    const key = `${ds}|${t}`;
    return (
      <div
        key={t}
        onClick={() => openCreate(ds, t)}
        onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY, slot: { date: ds, time: t } }); }}
        onDragOver={(e) => { e.preventDefault(); setHover(key); }}
        onDragLeave={() => setHover((h) => (h === key ? null : h))}
        onDrop={(e) => onDropSlot(e, ds, t)}
        className={`cursor-pointer border-b border-slate-100 px-1 transition dark:border-slate-800 ${isDayView ? "min-h-[76px] py-1.5" : "min-h-[46px] py-1"} ${hover === key ? "bg-[color:var(--p1)]/10 ring-2 ring-inset ring-[color:var(--p1)]" : "hover:bg-slate-50 dark:hover:bg-slate-800/40"}`}
      >
        <p className={`text-[9px] font-bold text-slate-400 ${isDayView ? "text-[10px]" : ""}`}>{t}</p>
        {cells.map((a) => (
          <div
            key={a.id}
            draggable
            onDragStart={(e) => { e.dataTransfer.setData("text/plain", String(a.id)); e.dataTransfer.effectAllowed = "move"; setDragId(a.id); }}
            onDragEnd={() => { setDragId(null); setHover(null); }}
            onClick={(e) => { e.stopPropagation(); openEdit(a); }}
            onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setMenu({ x: e.clientX, y: e.clientY, appt: a }); }}
            className={`group relative mb-1 cursor-grab rounded-lg border-l-4 p-1.5 shadow-sm transition active:cursor-grabbing ${statusStyle[String(a.status)] ?? ""} ${dragId === a.id || (clip?.cut && clip.appt.id === a.id) ? "opacity-40" : ""}`}
            title="Drag to reschedule · click to edit · right-click for more"
          >
            <button
              type="button"
              aria-label="Appointment actions"
              onClick={(e) => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); setMenu({ x: r.left, y: r.bottom + 4, appt: a }); }}
              className="absolute right-0.5 top-0.5 rounded-full p-1 text-slate-400 sm:p-0.5 hover:bg-white hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-white"
            >
              <MoreVertical size={13} />
            </button>
            <p className="truncate pr-4 text-[11px] font-bold text-slate-800 dark:text-slate-100 sm:text-xs">
              {String(a.patientName)}
              {!a.isRead && <span className="ml-1 rounded-full bg-rose-500 px-1 text-[8px] font-black text-white">NEW</span>}
            </p>
            <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">{String(a.treatmentType ?? "")}</p>
            {isDayView && (
              <div className="mt-1.5 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                {String(a.status) === "pending" && (
                  <button title="Confirm" onClick={() => quickStatus(a.id, "confirmed")} className="rounded-md bg-emerald-500 p-1 text-white hover:brightness-110"><CheckCircle2 size={12} /></button>
                )}
                {(String(a.status) === "pending" || String(a.status) === "confirmed") && (
                  <button title="Mark completed" onClick={() => quickStatus(a.id, "completed")} className="rounded-md bg-sky-500 p-1 text-white hover:brightness-110"><CheckCircle2 size={12} /></button>
                )}
                {can("emr", "create") && <button title="EMR · Add progress note" aria-label="Open EMR" onClick={() => openEmr(a.id)} className="rounded-md bg-violet-500 p-1 text-white hover:brightness-110"><ClipboardList size={12} /></button>}
                <SendNotification type="appointment" id={a.id} recipientPhone={String(a.phone ?? "")} recipientEmail={String(a.email ?? "")} compact />
                <button title="Delete" onClick={() => confirm("Delete this appointment?") && removeDirect(a.id)} className="ml-auto rounded-md bg-rose-500 p-1 text-white hover:brightness-110"><Trash2 size={12} /></button>
              </div>
            )}
          </div>
        ))}
      </div>
    );
  };

  const fld = (k: string, label: string, type = "text", options?: string[]) => (
    <div key={k} className={`min-w-0 ${k === "notes" || k === "email" ? "sm:col-span-2" : ""}`}>
      <label className="label">{label}</label>
      {type === "select" ? (
        k === "treatmentType" ? (
          <select className="input" value={modal?.form[k] ?? ""} onChange={(e) => setModal((m) => (m ? { ...m, form: { ...m.form, [k]: e.target.value } } : m))}>
            <option value="">— Select —</option>
            {treatments.map((t) => <option key={t.id} value={t.name}>{t.name}</option>)}
            <option value="Dental Consultation">Dental Consultation</option>
          </select>
        ) : (
          <select className="input" value={modal?.form[k] ?? ""} onChange={(e) => setModal((m) => (m ? { ...m, form: { ...m.form, [k]: e.target.value } } : m))}>
            {options?.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        )
      ) : k === "notes" ? (
        <textarea className="input" rows={2} value={modal?.form[k] ?? ""} onChange={(e) => setModal((m) => (m ? { ...m, form: { ...m.form, [k]: e.target.value } } : m))} />
      ) : (
        <input className="input" type={type} value={modal?.form[k] ?? ""} onChange={(e) => setModal((m) => (m ? { ...m, form: { ...m.form, [k]: e.target.value } } : m))} />
      )}
    </div>
  );

  return (
    <div className="min-w-0">
      <PageHeader title="Appointment Booking" subtitle="1 · 3 · 5 · 7 · 15 day views — drag & drop to reschedule, click a slot to add, click a card to edit.">
        <div className="flex shrink-0 rounded-xl border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800">
          <button onClick={() => setTab("calendar")} className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${tab === "calendar" ? "grad text-white" : "text-slate-500"}`}><CalendarDays size={14} /> Scheduler</button>
          <button onClick={() => setTab("list")} className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${tab === "list" ? "grad text-white" : "text-slate-500"}`}><List size={14} /> List</button>
        </div>
        {can("patients") && <button className="btn-ghost" onClick={() => openPatientLookup("profile")}><Search size={16} /> <span className="hidden sm:inline">Patient Lookup</span></button>}
        {can("appointments", "create") && <button className="btn-primary" onClick={() => openCreate()}><Plus size={16} /> New Appointment</button>}
      </PageHeader>

      {tab === "list" ? (
        <ListTab />
      ) : (
        <>
          <div className="card mb-4 flex flex-wrap items-center gap-2 p-3">
            {VIEWS.map((v) => (
              <button key={v} onClick={() => setView(v)} className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${view === v ? "grad text-white shadow" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"}`}>
                {v} {v === 1 ? "Day" : "Days"}
              </button>
            ))}
            <span className="mx-1 hidden h-6 w-px bg-slate-200 dark:bg-slate-700 md:block" />
            <button className="btn-ghost !px-2.5 !py-1.5" onClick={() => setAnchor(addDays(anchor, -view))} aria-label="Previous"><ChevronLeft size={16} /></button>
            <button className="btn-ghost !py-1.5 text-xs" onClick={() => setAnchor(new Date())}>Today</button>
            <button className="btn-ghost !px-2.5 !py-1.5" onClick={() => setAnchor(addDays(anchor, view))} aria-label="Next"><ChevronRight size={16} /></button>
            <span className="order-last w-full text-xs font-bold text-slate-500 sm:order-none sm:w-auto">{pretty(rangeFrom)}{view > 1 && ` – ${pretty(rangeTo)}`}</span>
            <select className="input min-w-0 flex-1 !py-1.5 text-xs sm:!w-auto sm:flex-none" aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All statuses</option>
              {STATUSES.map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}
            </select>
            {loading && <span className="text-xs font-semibold text-slate-400">loading…</span>}
          </div>

          {clip && (
            <div className="grad-soft mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--p1)]/30 px-4 py-2 text-sm">
              {clip.cut ? <Scissors size={15} /> : <Copy size={15} />}
              <span><b>{String(clip.appt.patientName)}</b> {clip.cut ? "cut" : "copied"} — right-click any time slot and choose <b>Paste</b>.</span>
              <button className="ml-auto text-xs font-bold text-slate-500 hover:text-rose-500" onClick={() => setClip(null)}>Clear</button>
            </div>
          )}
          <div className="card overflow-x-auto">
            <div className="flex" style={{ minWidth: isDayView ? undefined : `${view * 132 + 8}px` }}>
              {daysArr.map((d) => {
                const ds = dstr(d);
                const dayAppts = visible.filter((a) => a.date === ds);
                const isToday = ds === todayStr();
                const dayKey = `${ds}|__day`;
                return (
                  <div key={ds} className="flex min-w-[132px] flex-1 flex-col border-r border-slate-100 last:border-r-0 dark:border-slate-800">
                    <div
                      onDragOver={(e) => { e.preventDefault(); setHover(dayKey); }}
                      onDragLeave={() => setHover((h) => (h === dayKey ? null : h))}
                      onDrop={(e) => onDropDay(e, ds)}
                      className={`${isToday ? "grad text-white" : "bg-slate-50 text-slate-700 dark:bg-slate-800/60 dark:text-slate-200"} ${hover === dayKey ? "ring-2 ring-inset ring-[color:var(--p1)]" : ""} border-b border-slate-200 px-2 py-2 text-center dark:border-slate-700`}
                    >
                      <p className="text-[10px] font-black uppercase tracking-wide">{WDAY[d.getDay()]} {isToday && "· Today"}</p>
                      <p className="text-lg font-black leading-tight">{d.getDate()}</p>
                      <p className={`text-[10px] font-semibold ${isToday ? "text-white/80" : "text-slate-400"}`}>{dayAppts.length} appt{dayAppts.length === 1 ? "" : "s"}</p>
                    </div>
                    <div>{SLOTS.map((t) => slotCell(ds, t))}</div>
                  </div>
                );
              })}
            </div>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            💡 Right-click an appointment (or tap ⋮) to Edit, open EMR, Copy, Cut or Delete; right-click an empty slot to Paste. Drag a card to another slot or day header to reschedule.
          </p>
        </>
      )}

      {menu && (
        <div
          role="menu"
          aria-label={menu.appt ? "Appointment menu" : "Time slot menu"}
          className="fixed z-[95] max-h-[calc(100vh-16px)] w-[min(15rem,calc(100vw-16px))] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          style={{ left: Math.max(8, Math.min(menu.x, window.innerWidth - Math.min(248, window.innerWidth - 8))), top: Math.max(8, Math.min(menu.y, window.innerHeight - (menu.appt ? 420 : 130))) }}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
        >
          {menu.appt ? (
            <>
              <p className="truncate px-3 pb-1 pt-1.5 text-[11px] font-black uppercase tracking-wide text-slate-400">{String(menu.appt.patientName)} · {String(menu.appt.time)}</p>
              {can("appointments", "edit") && mi("Edit", <Pencil size={15} />, () => openEdit(menu.appt!))}
              {can("emr", "create") && mi("EMR · Add progress note", <ClipboardList size={15} className="text-[var(--p2)] dark:text-[var(--p1)]" />, () => openEmr(menu.appt!.id))}
              {can("appointments", "create") && mi("Copy", <Copy size={15} />, () => { setClip({ appt: menu.appt!, cut: false }); toast("Copied — right-click a slot to paste"); })}
              {can("appointments", "edit") && mi("Cut (move)", <Scissors size={15} />, () => { setClip({ appt: menu.appt!, cut: true }); toast("Cut — right-click a slot to paste"); })}
              {can("appointments", "edit") && (
                <>
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  {mi("Mark confirmed", <CheckCircle2 size={15} className="text-sky-500" />, () => quickStatus(menu.appt!.id, "confirmed"), { disabled: menu.appt.status === "confirmed" })}
                  {mi("Mark completed", <CheckCircle2 size={15} className="text-emerald-500" />, () => quickStatus(menu.appt!.id, "completed"), { disabled: menu.appt.status === "completed" })}
                  {mi("Mark cancelled", <XCircle size={15} className="text-amber-500" />, () => quickStatus(menu.appt!.id, "cancelled"), { disabled: menu.appt.status === "cancelled" })}
                  {mi("WhatsApp Patient & Doctor", <MessageCircle size={15} className="text-emerald-500" />, () => {
                    const reservation = reserveAppointmentWhatsApp(String(menu.appt!.phone ?? ""), clinic.doctorWhatsapp || clinic.whatsapp, "status");
                    void sendAppointmentWhatsApp(menu.appt!.id, "status", reservation, toast, openWhatsAppModal);
                  })}
                  {String(menu.appt.status) === "completed" && mi("Request feedback", <MessageCircle size={15} className="text-emerald-500" />, () => {
                    const reservation = reserveAppointmentWhatsApp(String(menu.appt!.phone ?? ""), "", "feedback");
                    void sendAppointmentWhatsApp(menu.appt!.id, "feedback", reservation, toast, openWhatsAppModal);
                  })}
                </>
              )}
              {can("appointments", "delete") && (
                <>
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  {mi("Delete", <Trash2 size={15} />, () => { if (confirm("Delete this appointment?")) removeDirect(menu.appt!.id); }, { danger: true })}
                </>
              )}
            </>
          ) : (
            <>
              <p className="px-3 pb-1 pt-1.5 text-[11px] font-black uppercase tracking-wide text-slate-400">{pretty(menu.slot!.date)} · {menu.slot!.time}</p>
              {can("appointments", "create") && mi("New appointment here", <Plus size={15} />, () => openCreate(menu.slot!.date, menu.slot!.time))}
              {mi(clip ? `Paste ${String(clip.appt.patientName)}` : "Paste (nothing copied yet)", <ClipboardPaste size={15} />, () => paste(menu.slot!.date, menu.slot!.time), { disabled: !clip })}
            </>
          )}
        </div>
      )}

      <Modal open={modal !== null} onClose={() => setModal(null)} title={modal?.row ? "Edit Appointment" : "New Appointment"}>
        {modal && (
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            {fld("date", "Date", "date")}
            <div>
              <label className="label">Time</label>
              <select className="input" value={modal.form.time} onChange={(e) => setModal((m) => (m ? { ...m, form: { ...m.form, time: e.target.value } } : m))}>
                {SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label">Patient *</label>
              <PatientSearchField
                value={modal.form.patientId}
                required
                allowClear={false}
                ariaLabel="Selected patient"
                placeholder="Type patient name, phone or ID to search…"
                onChange={(pid, p) =>
                  setModal((m) =>
                    m
                      ? {
                          ...m,
                          form: {
                            ...m.form,
                            patientId: pid,
                            patientName: p ? `${p.firstName} ${p.lastName ?? ""}`.trim() : "",
                            phone: p?.phone ?? "",
                            email: p?.email ?? "",
                          },
                        }
                      : m,
                  )
                }
              />
              {modal.form.patientId && <p className="mt-1 text-xs text-slate-500">Patient ID: {modal.form.patientId} · contact details filled from the patient record</p>}
            </div>
            {fld("phone", "Phone", "tel")}
            {fld("email", "Email", "email")}
            {fld("treatmentType", "Treatment", "select", [])}
            <div className="min-w-0">
              <label className="label">Dentist</label>
              <DentistSelect value={modal.form.dentist} onChange={(v) => setModal((m) => (m ? { ...m, form: { ...m.form, dentist: v } } : m))} />
            </div>
            {fld("status", "Status", "select", STATUSES)}
            {fld("source", "Source", "select", ["walk-in", "phone", "online", "follow-up"])}
            {fld("notes", "Notes", "textarea")}
            <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-2">
                {modal.row && can("appointments", "delete") && (
                  <button type="button" className="btn-danger" onClick={() => { if (confirm("Delete this appointment?")) { setModal(null); removeDirect(modal.row!.id); } }}>
                    <Trash2 size={16} /> Delete
                  </button>
                )}
                {modal.row && (
                  <button
                    type="button"
                    className="btn-ghost !py-1.5 text-xs text-emerald-600"
                    onClick={() => {
                      const reservation = reserveAppointmentWhatsApp(String(modal.form.phone), clinic.doctorWhatsapp || clinic.whatsapp, "status");
                      void sendAppointmentWhatsApp(modal.row!.id, "status", reservation, toast, openWhatsAppModal);
                    }}
                  >
                    <MessageCircle size={15} /> WhatsApp Patient & Doctor
                  </button>
                )}
                {modal.row && can("emr", "create") && (
                  <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={() => { const id = modal.row!.id; setModal(null); openEmr(id); }}>
                    <ClipboardList size={15} /> EMR · Progress note
                  </button>
                )}
                {modal.row && <SendNotification type="appointment" id={modal.row.id} recipientPhone={String(modal.form.phone)} recipientEmail={String(modal.form.email)} />}
              </div>
              <div className="flex gap-2">
                <button type="button" className="btn-ghost flex-1 sm:flex-none" onClick={() => setModal(null)}>Cancel</button>
                <button className="btn-primary flex-1 sm:flex-none" disabled={busy || !modal.form.patientName}>{busy ? "Saving…" : "Save"}</button>
              </div>
            </div>
          </form>
        )}
      </Modal>
      <PatientLookupModal open={patientLookupOpen} onClose={() => setPatientLookupOpen(false)} onSelect={choosePatient} />
    </div>
  );
}

function ListTab() {
  const { can, clinic, toast, openWhatsAppModal } = useAdmin();
  const router = useRouter();
  const setStatus = async (r: Row, status: string, refresh: () => void) => {
    const reservation = reserveAppointmentWhatsApp(String(r.phone ?? ""), clinic.doctorWhatsapp || clinic.whatsapp, "status");
    try {
      await api(`/api/appointments/${r.id}`, { method: "PUT", json: { status, isRead: true } });
      await sendAppointmentWhatsApp(r.id, "status", reservation, toast, openWhatsAppModal);
      refresh();
    } catch (e) { closeAppointmentWhatsApp(reservation); toast((e as Error).message, "err"); }
  };
  return (
    <ResourcePage
      resource="appointments"
      module="appointments"
      title="Appointment List"
      subtitle="Full table with filters, bulk upload and export."
      dateFilter
      defaultDays="all"
      filters={[
        { key: "status", label: "Status", options: STATUSES },
        { key: "source", label: "Source", options: ["online", "walk-in", "phone", "follow-up"] },
      ]}
      lookups={{ patients: { resource: "patients", label: (r) => `${r.firstName} ${r.lastName ?? ""}`.trim(), sub: (r) => String(r.phone ?? "") } }}
      onFieldChange={(key, value, _form, rows) => {
        if (key !== "patientId") return;
        const p = rows.patients?.find((x) => x.id === Number(value));
        return p
          ? {
              patientName: `${p.firstName} ${p.lastName ?? ""}`.trim(),
              phone: String(p.phone ?? ""),
              email: String(p.email ?? ""),
            }
          : { patientName: "" };
      }}
      fields={[
        { key: "date", label: "Date", type: "date", required: true, default: () => todayStr() },
        { key: "time", label: "Time", type: "select", options: SLOTS, required: true },
        { key: "patientId", label: "Patient", type: "select", lookup: "patients", required: true, hideInTable: true, span: 2 },
        { key: "patientName", label: "Patient Name", required: true, hideInForm: true, render: (r) => <span className="font-semibold">{String(r.patientName)}{!r.isRead && <span className="ml-2 rounded-full bg-rose-500 px-1.5 text-[10px] font-black text-white">NEW</span>}</span> },
        { key: "phone", label: "Phone", type: "tel" },
        { key: "email", label: "Email", type: "email", hideInTable: true },
        { key: "treatmentType", label: "Treatment" },
        { key: "dentist", label: "Dentist", default: clinic.doctor, hideInTable: true, renderInput: (v, set) => <DentistSelect value={v} onChange={set} /> },
        { key: "status", label: "Status", type: "select", options: STATUSES, default: "confirmed", render: (r) => <Badge value={r.status} /> },
        { key: "source", label: "Source", type: "select", options: ["walk-in", "phone", "online", "follow-up"], default: "walk-in", badge: true },
        { key: "notes", label: "Notes", type: "textarea", hideInTable: true },
      ]}
      onBeforeSave={(f) => ({ ...f, isRead: true })}
      onSaveStart={(form, editing) => {
        const purpose: AppointmentMessagePurpose | null = !editing
          ? "scheduled"
          : form.status !== editing.status
            ? "status"
            : form.date !== editing.date || form.time !== editing.time
              ? "rescheduled"
              : null;
        if (!purpose) return null;
        return { purpose, reservation: reserveAppointmentWhatsApp(String(form.phone ?? editing?.phone ?? ""), clinic.doctorWhatsapp || clinic.whatsapp, purpose) };
      }}
      onSaveComplete={(result, _form, _editing, context) => {
        if (!context) return;
        const c = context as { purpose: AppointmentMessagePurpose; reservation: WhatsAppReservation };
        return sendAppointmentWhatsApp(result.id, c.purpose, c.reservation, toast, openWhatsAppModal);
      }}
      onSaveFailure={(context) => {
        if (context) closeAppointmentWhatsApp((context as { reservation: WhatsAppReservation }).reservation);
      }}
      rowActions={(r, { refresh }) => (
        <>
          {r.status === "pending" && can("appointments", "edit") && <button title="Confirm" className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30" onClick={() => setStatus(r, "confirmed", refresh)}><CheckCircle2 size={16} /></button>}
          {(r.status === "pending" || r.status === "confirmed") && can("appointments", "edit") && <button title="Cancel" className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30" onClick={() => setStatus(r, "cancelled", refresh)}><XCircle size={16} /></button>}
          {can("emr", "create") && <button title="EMR · Add progress note" aria-label="Open EMR" className="rounded-lg p-1.5 text-[var(--p2)] hover:bg-slate-100 dark:text-[var(--p1)] dark:hover:bg-slate-800" onClick={() => router.push(`/admin/emr?appointment=${r.id}`)}><ClipboardList size={16} /></button>}
          <SendNotification type="appointment" id={r.id} recipientEmail={String(r.email ?? "")} recipientPhone={String(r.phone ?? "")} compact />
        </>
      )}
    />
  );
}
