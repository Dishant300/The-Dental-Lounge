"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, useAdmin } from "@/components/admin/context";
import { DaysFilter, PageHeader, StatCard } from "@/components/admin/ui";
import { formatINR } from "@/lib/utils";

type KV = { k: string | null; v: number; rev?: number };
type Data = {
  range: { from: string; to: string };
  finance: { month: string; revenue: number; expenses: number; profit: number }[];
  apptByDay: { d: string; v: number }[];
  apptStatus: KV[];
  treatmentMix: KV[];
  sources: KV[];
  peakHours: KV[];
  newPatients: { m: string; v: number }[];
  paymentMethods: KV[];
  topPatients: { name: string; v: number }[];
  totals: { revenue: number | null; expenses: number | null; appointments: number; completed: number; cancelled: number; newPatients: number };
  canViewFinance?: boolean;
};
const C = ["#0fb5b1", "#154f9c", "#d4a017", "#ec4899", "#8b5cf6", "#f97316", "#10b981", "#64748b"];

function Panel({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return <div className={`card p-5 ${className}`}><h3 className="mb-3 font-bold">{title}</h3>{children}</div>;
}

export default function AnalyticsPage() {
  const { toast } = useAdmin();
  const [days, setDays] = useState("90");
  const [range, setRange] = useState<{ from?: string; to?: string }>({});
  const [d, setD] = useState<Data | null>(null);

  useEffect(() => {
    const p = new URLSearchParams();
    if (range.from || range.to) { if (range.from) p.set("from", range.from); if (range.to) p.set("to", range.to); } else p.set("days", days === "all" ? "3650" : days);
    api<Data>(`/api/analytics?${p}`).then(setD).catch((e) => toast(e.message, "err"));
  }, [days, range, toast]);

  if (!d) return <div className="text-slate-400">Loading analytics…</div>;
  const t = d.totals;
  const fin = !!d.canViewFinance && t.revenue !== null;
  const rev = t.revenue ?? 0;
  const exp = t.expenses ?? 0;
  const tip = { contentStyle: { borderRadius: 12, border: "none", boxShadow: "0 10px 30px rgba(0,0,0,.15)" } };

  return (
    <div className="space-y-6">
      <PageHeader title="Analytics" subtitle={`Insights for ${d.range.from} → ${d.range.to}`}>
        <DaysFilter value={days} onChange={(v) => { setDays(v); setRange({}); }} from={range.from} to={range.to} onRange={(f, to) => setRange({ from: f, to })} />
      </PageHeader>
      <div className={`grid gap-4 sm:grid-cols-2 ${fin ? "xl:grid-cols-4" : ""}`}>
        {fin && <StatCard accent label="Collections" value={formatINR(rev)} sub={`Net profit ${formatINR(rev - exp)}`} />}
        {fin && <StatCard label="Expenses" value={formatINR(exp)} sub={`${rev ? Math.round((exp / rev) * 100) : 0}% of revenue`} />}
        <StatCard label="Appointments" value={t.appointments} sub={`${t.appointments ? Math.round((t.completed / t.appointments) * 100) : 0}% completed · ${t.cancelled} cancelled`} />
        <StatCard label="New Patients" value={t.newPatients} sub="Registered in period" />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {fin && <Panel title="Revenue vs Expenses vs Profit (monthly)" className="xl:col-span-2">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={d.finance}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${v / 1000}k`} />
              <Tooltip formatter={(v) => formatINR(Number(v))} {...tip} />
              <Legend />
              <Bar dataKey="revenue" fill="var(--p1)" radius={[6, 6, 0, 0]} />
              <Bar dataKey="expenses" fill="#f43f5e" radius={[6, 6, 0, 0]} />
              <Bar dataKey="profit" fill="var(--p2)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>}
        <Panel title="Appointment Outcomes" className={fin ? "" : "xl:col-span-3"}>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={d.apptStatus} dataKey="v" nameKey="k" innerRadius={55} outerRadius={90} paddingAngle={3}>{d.apptStatus.map((_, i) => <Cell key={i} fill={C[i % C.length]} />)}</Pie>
              <Tooltip {...tip} />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex flex-wrap justify-center gap-3 text-xs">{d.apptStatus.map((s, i) => <span key={s.k} className="flex items-center gap-1 capitalize"><span className="h-2.5 w-2.5 rounded-full" style={{ background: C[i % C.length] }} />{s.k} ({s.v})</span>)}</div>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title="Top Treatments (count)">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={d.treatmentMix} layout="vertical" margin={{ left: 10 }}>
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="k" width={130} tick={{ fontSize: 11 }} />
              <Tooltip {...tip} formatter={(v, n) => (n === "rev" ? formatINR(Number(v)) : v)} />
              <Bar dataKey="v" name="Procedures" fill="var(--p1)" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
        <Panel title="Peak Hours (appointments by hour)">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={d.peakHours.map((h) => ({ ...h, k: `${h.k}:00` }))}>
              <XAxis dataKey="k" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip {...tip} />
              <Bar dataKey="v" name="Appointments" fill="var(--p2)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
        <Panel title="Busiest Days of Week">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={d.apptByDay}>
              <XAxis dataKey="d" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip {...tip} />
              <Bar dataKey="v" name="Appointments" fill="var(--p3)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
      </div>

      <div className={`grid gap-6 ${fin ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}>
        <Panel title="New Patients Trend" className="xl:col-span-2">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={d.newPatients}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="m" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip {...tip} />
              <Line type="monotone" dataKey="v" name="New patients" stroke="var(--p2)" strokeWidth={3} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </Panel>
        <Panel title="Booking Sources">
          <ResponsiveContainer width="100%" height={180}>
            <PieChart><Pie data={d.sources} dataKey="v" nameKey="k" outerRadius={70}>{d.sources.map((_, i) => <Cell key={i} fill={C[(i + 2) % C.length]} />)}</Pie><Tooltip {...tip} /></PieChart>
          </ResponsiveContainer>
          <div className="flex flex-wrap justify-center gap-3 text-xs">{d.sources.map((s, i) => <span key={s.k} className="flex items-center gap-1 capitalize"><span className="h-2.5 w-2.5 rounded-full" style={{ background: C[(i + 2) % C.length] }} />{s.k} ({s.v})</span>)}</div>
        </Panel>
        {fin && <Panel title="Payment Methods">
          <div className="space-y-2">
            {d.paymentMethods.map((m, i) => {
              const total = d.paymentMethods.reduce((s, x) => s + x.v, 0) || 1;
              return (
                <div key={m.k}>
                  <div className="flex justify-between text-xs font-semibold capitalize"><span>{m.k}</span><span>{formatINR(m.v)}</span></div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-2 rounded-full" style={{ width: `${(m.v / total) * 100}%`, background: C[i % C.length] }} /></div>
                </div>
              );
            })}
          </div>
          <h4 className="mb-2 mt-5 text-xs font-bold uppercase text-slate-500">Top Patients by Billing</h4>
          {d.topPatients.map((p, i) => <div key={i} className="flex justify-between border-b border-slate-100 py-1.5 text-sm last:border-0 dark:border-slate-800"><span>{p.name}</span><span className="font-bold">{formatINR(p.v)}</span></div>)}
        </Panel>}
      </div>
    </div>
  );
}
