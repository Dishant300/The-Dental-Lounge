"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, Printer, RefreshCw } from "lucide-react";
import { ResourcePage, type Row } from "@/components/admin/ResourcePage";
import { api, useAdmin } from "@/components/admin/context";
import { esc, printDoc, totalsTable } from "@/components/admin/printDoc";
import { StatCard } from "@/components/admin/ui";
import { formatINR, todayStr } from "@/lib/utils";

export default function PayrollPage() {
  const { toast, can, clinic } = useAdmin();
  const [month, setMonth] = useState(todayStr().slice(0, 7));
  const [key, setKey] = useState(0);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ data: Row[] }>(`/api/payroll?f_month=${month}&limit=500`).then((d) => setRows(d.data)).catch(() => setRows([]));
  }, [month, key]);

  async function generate() {
    setBusy(true);
    try {
      const r = await api<{ created: number; updated: number; skipped: number; workingDays: number }>("/api/payroll/generate", { method: "POST", json: { month } });
      toast(`Payroll for ${month}: ${r.created} created, ${r.updated} recalculated, ${r.skipped} already paid (${r.workingDays} working days)`);
      setKey((k) => k + 1);
    } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  }
  async function markPaid(r: Row) {
    try {
      await api(`/api/payroll/${r.id}`, { method: "PUT", json: { status: "paid", paidOn: todayStr(), method: r.method || "bank" } });
      toast("Marked as paid");
      setKey((k) => k + 1);
    } catch (e) { toast((e as Error).message, "err"); }
  }
  const payslip = (r: Row, name: string) => {
    const ok = printDoc(
      `Payslip ${name} ${r.month}`,
      `<h2>PAYSLIP — ${esc(r.month)}</h2><p><b>Employee:</b> ${esc(name)}<br/><b>Working days:</b> ${esc(r.workingDays)} · <b>Payable days:</b> ${esc(r.payableDays)} · <b>Absent:</b> ${esc(r.absentDays)} · <b>Half-days:</b> ${esc(r.halfDays)} · <b>Paid leave:</b> ${esc(r.leaveDays)}</p>` +
        totalsTable([["Monthly salary", formatINR(r.monthlySalary as number)], ["Earned for payable days", formatINR(r.earned as number)], ["Allowances", formatINR(r.allowances as number)], ["Deductions", `- ${formatINR(r.deductions as number)}`], ["Net Pay", formatINR(r.netPay as number), true]]) +
        `<p class="ft">Status: ${esc(String(r.status).toUpperCase())}${r.paidOn ? ` · Paid on ${esc(r.paidOn)}` : ""}${r.method ? ` · ${esc(r.method)}` : ""}</p>`,
      clinic,
    );
    if (!ok) toast("Your browser blocked the print window — allow pop-ups for this site", "err");
  };

  const sum = (f: (r: Row) => boolean) => rows.filter(f).reduce((s, r) => s + Number(r.netPay ?? 0), 0);
  return (
    <div>
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <StatCard accent label={`Net payroll · ${month}`} value={formatINR(sum(() => true))} sub={`${rows.length} staff`} />
        <StatCard label="Paid" value={formatINR(sum((r) => r.status === "paid"))} sub={`${rows.filter((r) => r.status === "paid").length} payslips`} />
        <StatCard label="Pending" value={formatINR(sum((r) => r.status !== "paid"))} sub={`${rows.filter((r) => r.status !== "paid").length} payslips`} />
      </div>
      <ResourcePage
        key={`${month}-${key}`}
        resource="payroll"
        module="payroll"
        title="Payroll"
        subtitle="Pay = monthly salary ÷ working days (Mon–Sat) × payable days. Only days marked Absent (1 day) or Half-day (½ day) reduce pay; unmarked days and paid leave are paid."
        fixedFilters={{ month }}
        filters={[{ key: "status", label: "Status", options: ["pending", "paid"] }]}
        lookups={{ staff: { resource: "staff", label: (r) => String(r.name), sub: (r) => String(r.designation ?? "") } }}
        createLabel="Add Manually"
        headerActions={
          <>
            <input type="month" className="input w-full sm:!w-auto" aria-label="Payroll month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
            {can("payroll", "create") && <button className="btn-primary" disabled={busy} onClick={generate}><RefreshCw size={16} className={busy ? "animate-spin" : ""} /> Generate from attendance</button>}
          </>
        }
        fields={[
          { key: "staffId", label: "Staff", type: "select", lookup: "staff", required: true },
          { key: "month", label: "Month (YYYY-MM)", required: true, default: month, hideInTable: true },
          { key: "workingDays", label: "Working Days", type: "number" },
          { key: "payableDays", label: "Payable Days", type: "number" },
          { key: "absentDays", label: "Absent", type: "number" },
          { key: "halfDays", label: "Half-days", type: "number", hideInTable: true },
          { key: "leaveDays", label: "Paid Leave", type: "number", hideInTable: true },
          { key: "monthlySalary", label: "Monthly Salary", type: "money", hideInTable: true },
          { key: "earned", label: "Earned", type: "money", required: true },
          { key: "allowances", label: "Allowances", type: "money", default: 0 },
          { key: "deductions", label: "Deductions", type: "money", default: 0 },
          { key: "netPay", label: "Net Pay", type: "money", hideInForm: true },
          { key: "status", label: "Status", type: "select", options: ["pending", "paid"], default: "pending", badge: true },
          { key: "paidOn", label: "Paid On", type: "date" },
          { key: "method", label: "Method", type: "select", options: ["bank", "cash", "upi", "cheque"], hideInTable: true },
          { key: "notes", label: "Notes", type: "textarea", hideInTable: true },
        ]}
        rowActions={(r, { lookups }) => (
          <>
            {r.status !== "paid" && can("payroll", "edit") && <button title="Mark as paid" className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30" onClick={() => markPaid(r)}><BadgeCheck size={16} /></button>}
            <button title="Print payslip" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => payslip(r, lookups.staff?.get(Number(r.staffId)) ?? `#${r.staffId}`)}><Printer size={16} /></button>
          </>
        )}
      />
    </div>
  );
}
