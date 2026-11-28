"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarCheck2, ClipboardList, Users } from "lucide-react";
import { ResourcePage, type Row } from "@/components/admin/ResourcePage";
import { api, useAdmin } from "@/components/admin/context";
import { PageHeader } from "@/components/admin/ui";
import { todayStr } from "@/lib/utils";

const STATUS = [
  { v: "present", l: "Present", c: "bg-emerald-500" },
  { v: "half-day", l: "Half-day", c: "bg-amber-500" },
  { v: "absent", l: "Absent", c: "bg-rose-500" },
  { v: "leave", l: "Paid leave", c: "bg-sky-500" },
];

function MarkTab() {
  const { toast, can } = useAdmin();
  const [date, setDate] = useState(todayStr());
  const [people, setPeople] = useState<Row[]>([]);
  const [marks, setMarks] = useState<Row[]>([]);
  const editable = can("attendance", "create") && can("attendance", "edit");

  const load = useCallback(() => {
    api<{ data: Row[] }>("/api/staff?f_isActive=true&limit=500&sort=name&dir=asc").then((d) => setPeople(d.data)).catch((e) => toast(e.message, "err"));
    api<{ data: Row[] }>(`/api/attendance?from=${date}&to=${date}&limit=500`).then((d) => setMarks(d.data)).catch(() => {});
  }, [date, toast]);
  useEffect(() => { load(); }, [load]);

  async function mark(staffId: number, patch: Record<string, unknown>) {
    try {
      const ex = marks.find((m) => m.staffId === staffId);
      if (ex) await api(`/api/attendance/${ex.id}`, { method: "PUT", json: patch });
      else await api("/api/attendance", { method: "POST", json: { staffId, date, status: "present", ...patch } });
      load();
    } catch (e) { toast((e as Error).message, "err"); }
  }
  async function markAllPresent() {
    const todo = people.filter((p) => !marks.some((m) => m.staffId === p.id));
    await Promise.all(todo.map((p) => api("/api/attendance", { method: "POST", json: { staffId: p.id, date, status: "present" } }).catch(() => null)));
    toast(todo.length ? `Marked ${todo.length} staff present` : "Everyone is already marked");
    load();
  }

  return (
    <div>
      <PageHeader title="Mark Attendance" subtitle="Tap a status for each staff member. Changes save immediately.">
        <input type="date" className="input w-full sm:!w-auto" aria-label="Attendance date" value={date} max={todayStr()} onChange={(e) => setDate(e.target.value)} />
        {editable && <button className="btn-primary" onClick={markAllPresent}>Mark unmarked as present</button>}
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-2 text-xs font-bold">
        {STATUS.map((s) => <span key={s.v} className="rounded-full bg-white px-3 py-1.5 shadow-sm dark:bg-slate-800"><span className={`mr-1.5 inline-block h-2 w-2 rounded-full ${s.c}`} />{s.l}: {marks.filter((m) => m.status === s.v).length}</span>)}
        <span className="rounded-full bg-white px-3 py-1.5 shadow-sm dark:bg-slate-800">Not marked: {people.filter((p) => !marks.some((m) => m.staffId === p.id)).length}</span>
      </div>
      <div className="space-y-2">
        {people.length === 0 && <div className="card p-8 text-center text-sm text-slate-400">No active staff yet — add them under the Staff tab.</div>}
        {people.map((p) => {
          const m = marks.find((x) => x.staffId === p.id);
          return (
            <div key={p.id} className="card flex flex-wrap items-center gap-3 p-3">
              <div className="grad grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-black text-white">{String(p.name).slice(0, 1)}</div>
              <div className="min-w-[140px] flex-1">
                <p className="font-bold">{String(p.name)}</p>
                <p className="text-xs text-slate-500">{String(p.designation ?? "")}</p>
              </div>
              <div className="flex flex-wrap gap-1" role="group" aria-label={`Status for ${p.name}`}>
                {STATUS.map((s) => (
                  <button key={s.v} disabled={!editable} onClick={() => mark(p.id, { status: s.v })} className={`rounded-full px-3 py-1.5 text-xs font-bold transition disabled:opacity-60 ${m?.status === s.v ? `${s.c} text-white shadow` : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"}`}>{s.l}</button>
                ))}
              </div>
              <div className="flex w-full items-center gap-1 text-xs text-slate-500 sm:w-auto">
                In <input type="time" className="input min-w-0 flex-1 !py-1 text-xs sm:!w-auto sm:flex-none" aria-label="Check-in time" disabled={!editable} defaultValue={String(m?.checkIn ?? "")} key={`i${m?.id}${m?.checkIn}`} onBlur={(e) => e.target.value !== String(m?.checkIn ?? "") && mark(p.id, { checkIn: e.target.value })} />
                Out <input type="time" className="input min-w-0 flex-1 !py-1 text-xs sm:!w-auto sm:flex-none" aria-label="Check-out time" disabled={!editable} defaultValue={String(m?.checkOut ?? "")} key={`o${m?.id}${m?.checkOut}`} onBlur={(e) => e.target.value !== String(m?.checkOut ?? "") && mark(p.id, { checkOut: e.target.value })} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function AttendancePage() {
  const [tab, setTab] = useState<"mark" | "register" | "staff">("mark");
  const tabs = [["mark", "Mark Attendance", CalendarCheck2], ["register", "Attendance Register", ClipboardList], ["staff", "Staff", Users]] as const;
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map(([id, label, Icon]) => <button key={id} className={`btn !rounded-full ${tab === id ? "grad text-white" : "btn-ghost"}`} onClick={() => setTab(id)}><Icon size={16} /> {label}</button>)}
      </div>
      {tab === "mark" && <MarkTab />}
      {tab === "register" && (
        <ResourcePage
          resource="attendance"
          module="attendance"
          title="Attendance Register"
          subtitle="Every attendance entry, with filters, export and bulk upload."
          dateFilter
          defaultDays="30"
          filters={[{ key: "status", label: "Status", options: STATUS.map((s) => s.v) }]}
          lookups={{ staff: { resource: "staff", label: (r) => String(r.name) } }}
          fields={[
            { key: "date", label: "Date", type: "date", required: true, default: () => todayStr() },
            { key: "staffId", label: "Staff", type: "select", lookup: "staff", required: true },
            { key: "status", label: "Status", type: "select", options: STATUS.map((s) => s.v), default: "present", badge: true },
            { key: "checkIn", label: "Check-in", type: "time" },
            { key: "checkOut", label: "Check-out", type: "time" },
            { key: "notes", label: "Notes" },
          ]}
        />
      )}
      {tab === "staff" && (
        <ResourcePage
          resource="staff"
          module="attendance"
          title="Staff"
          subtitle="Employees for attendance and payroll. Monthly salary is used to calculate pay."
          createLabel="Add Staff"
          fields={[
            { key: "name", label: "Name", required: true },
            { key: "designation", label: "Designation" },
            { key: "phone", label: "Phone", type: "tel" },
            { key: "email", label: "Email", type: "email", hideInTable: true },
            { key: "monthlySalary", label: "Monthly Salary", type: "money", required: true },
            { key: "joinDate", label: "Joined", type: "date" },
            { key: "isActive", label: "Active", type: "boolean", default: true },
          ]}
        />
      )}
    </div>
  );
}
