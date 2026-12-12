"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, Users, IndianRupee, AlertTriangle, Bell, TrendingUp, TrendingDown, Wallet, Plus, Globe } from "lucide-react";
import { Area, AreaChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, useAdmin } from "@/components/admin/context";
import { Badge, StatCard, PageHeader } from "@/components/admin/ui";
import { SendNotification } from "@/components/admin/SendNotification";
import { formatINR } from "@/lib/utils";
import { UpcomingBirthdays, type BirthdayRow } from "@/components/admin/BirthdayWishes";
import { closeAppointmentWhatsApp, reserveAppointmentWhatsApp, sendAppointmentWhatsApp } from "@/components/admin/appointment-whatsapp";

type Appt = { id: number; patientName: string; phone: string | null; email: string | null; date: string; time: string; treatmentType: string | null; status: string; source: string; isRead: boolean };
type Data = {
  today: Appt[];
  kpis: { todayCount: number; unreadBookings: number; patients: number; newPatientsMonth: number; revenueMonth: number | null; revenuePrevMonth: number | null; outstanding: number; expensesMonth: number | null; lowStock: number };
  lowStock: { id: number; name: string; quantity: number; reorderLevel: number; unit: string }[];
  upcoming: Appt[];
  recentOnline: Appt[];
  trend: { date: string; amount: number }[];
  statusMix: { status: string; c: number }[];
  birthdays: BirthdayRow[];
  canViewFinance?: boolean;
};

const COLORS = ["#10b981", "#0ea5e9", "#f59e0b", "#ef4444", "#8b5cf6"];

export default function Dashboard() {
  const { user, toast, can, clinic, openWhatsAppModal } = useAdmin();
  const [d, setD] = useState<Data | null>(null);
  const load = () => api<Data>("/api/dashboard").then(setD).catch((e) => toast(e.message, "err"));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function setStatus(id: number, status: string) {
    const appointment = d?.today.find((a) => a.id === id);
    const reservation = reserveAppointmentWhatsApp(String(appointment?.phone ?? ""), clinic.doctorWhatsapp || clinic.whatsapp, "status");
    try {
      await api(`/api/appointments/${id}`, { method: "PUT", json: { status, isRead: true } });
      await sendAppointmentWhatsApp(id, "status", reservation, toast, openWhatsAppModal);
      toast(`Appointment ${status}`);
      load();
    } catch (e) {
      closeAppointmentWhatsApp(reservation);
      toast((e as Error).message, "err");
    }
  }

  if (!d) return <div className="grid h-96 place-items-center text-slate-400">Loading dashboard…</div>;
  const k = d.kpis;
  const fin = !!d.canViewFinance && k.revenueMonth !== null;
  const growth = k.revenuePrevMonth ? Math.round((((k.revenueMonth ?? 0) - k.revenuePrevMonth) / k.revenuePrevMonth) * 100) : 100;
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="space-y-6">
      <PageHeader title={`${greet}, ${user.name.split(" ")[0]} 👋`} subtitle={new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}>
        {can("appointments", "create") && <Link href="/admin/appointments" className="btn-primary"><Plus size={16} /> New Appointment</Link>}
        {can("patients", "create") && <Link href="/admin/patients" className="btn-ghost"><Users size={16} /> Add Patient</Link>}
        <Link href="/" target="_blank" className="btn-ghost"><Globe size={16} /> Website</Link>
      </PageHeader>

      <div className={`grid gap-4 sm:grid-cols-2 ${fin ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}>
        <StatCard accent label="Today's Appointments" value={k.todayCount} sub={`${d.upcoming.length} upcoming this week`} icon={<CalendarDays />} />
        {fin && <StatCard label="Revenue This Month" value={formatINR(k.revenueMonth ?? 0)} sub={<span className={growth >= 0 ? "text-emerald-500 font-bold" : "text-rose-500 font-bold"}>{growth >= 0 ? <TrendingUp className="inline" size={12} /> : <TrendingDown className="inline" size={12} />} {Math.abs(growth)}% vs last month</span>} icon={<IndianRupee />} />}
        <StatCard label="Total Patients" value={k.patients} sub={`+${k.newPatientsMonth} new this month`} icon={<Users />} />
        <StatCard label="Outstanding Dues" value={formatINR(k.outstanding)} sub={fin ? `Expenses this month: ${formatINR(k.expensesMonth ?? 0)}` : "Unpaid invoice balances"} icon={<Wallet />} />
      </div>

      {k.unreadBookings > 0 && (
        <div className="grad-soft flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--p1)]/30 p-4">
          <span className="grad grid h-10 w-10 place-items-center rounded-xl text-white"><Bell className="animate-pulse" /></span>
          <p className="font-bold">{k.unreadBookings} new online booking{k.unreadBookings > 1 ? "s" : ""} waiting for confirmation</p>
          <Link href="/admin/appointments" className="btn-primary ml-auto !py-1.5">Review now</Link>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        {fin && <div className="card p-5 xl:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-bold">Collections – Last 30 Days</h3>
            <Link href="/admin/analytics" className="text-xs font-bold text-[var(--p2)] dark:text-[var(--p1)]">Full analytics →</Link>
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={d.trend}>
              <defs>
                <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--p1)" stopOpacity={0.6} />
                  <stop offset="100%" stopColor="var(--p2)" stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(v) => v.slice(5)} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `${v / 1000}k`} width={40} />
              <Tooltip formatter={(v) => formatINR(Number(v))} contentStyle={{ borderRadius: 12 }} />
              <Area type="monotone" dataKey="amount" stroke="var(--p2)" strokeWidth={2.5} fill="url(#g1)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>}
        <div className={`card p-5 ${fin ? "" : "xl:col-span-3"}`}>
          <h3 className="mb-3 font-bold">Appointment Status (30d)</h3>
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie data={d.statusMix} dataKey="c" nameKey="status" innerRadius={50} outerRadius={80} paddingAngle={3}>
                {d.statusMix.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip contentStyle={{ borderRadius: 12 }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="mt-2 flex flex-wrap justify-center gap-3 text-xs">
            {d.statusMix.map((s, i) => <span key={s.status} className="flex items-center gap-1 capitalize"><span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />{s.status} ({s.c})</span>)}
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card p-5 xl:col-span-2">
          <h3 className="mb-3 font-bold">Today&apos;s Schedule</h3>
          {d.today.length === 0 && <p className="py-8 text-center text-sm text-slate-400">No appointments scheduled for today.</p>}
          <div className="space-y-2">
            {d.today.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                <div className="grad grid h-12 w-14 place-items-center rounded-xl text-sm font-black text-white">{a.time}</div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{a.patientName}</p>
                  <p className="truncate text-xs text-slate-500">{a.treatmentType} · {a.phone}</p>
                </div>
                <Badge value={a.status} />
                <div className="flex items-center gap-1">
                  {a.status === "pending" && can("appointments", "edit") && <button className="btn-ghost !px-2 !py-1 text-xs" onClick={() => setStatus(a.id, "confirmed")}>Confirm</button>}
                  {a.status === "confirmed" && can("appointments", "edit") && <button className="btn-ghost !px-2 !py-1 text-xs" onClick={() => setStatus(a.id, "completed")}>Complete</button>}
                  <SendNotification type="appointment" id={a.id} recipientEmail={a.email} recipientPhone={a.phone} compact />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-6">
          <UpcomingBirthdays birthdays={d.birthdays ?? []} onChange={load} />
          <div className="card p-5">
            <h3 className="mb-3 flex items-center gap-2 font-bold"><Globe size={16} className="text-[var(--p1)]" /> Latest Online Bookings</h3>
            <div className="space-y-2">
              {d.recentOnline.map((a) => (
                <div key={a.id} className={`rounded-xl p-3 text-sm ${!a.isRead ? "grad-soft" : "bg-slate-50 dark:bg-slate-800/50"}`}>
                  <div className="flex items-center justify-between"><p className="font-bold">{a.patientName}</p><Badge value={a.status} /></div>
                  <p className="text-xs text-slate-500">{a.treatmentType} · {a.date} {a.time}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="card p-5">
            <h3 className="mb-3 flex items-center gap-2 font-bold"><AlertTriangle size={16} className="text-amber-500" /> Low Stock Alerts</h3>
            {d.lowStock.length === 0 && <p className="text-sm text-slate-400">All stock levels healthy.</p>}
            {d.lowStock.map((i) => (
              <div key={i.id} className="flex items-center justify-between border-b border-slate-100 py-2 text-sm last:border-0 dark:border-slate-800">
                <span>{i.name}</span>
                <span className="font-bold text-rose-500">{i.quantity} {i.unit} <span className="text-xs text-slate-400">/ min {i.reorderLevel}</span></span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
