"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Printer } from "lucide-react";
import { api, useAdmin, downloadFile } from "@/components/admin/context";
import { DaysFilter, PageHeader, Badge } from "@/components/admin/ui";
import { formatINR } from "@/lib/utils";

type RType = { id: string; name: string; desc: string };
type Resp = { type: string; from: string; to: string; rows: Record<string, unknown>[]; types: RType[] };

export default function ReportsPage() {
  const { toast, can } = useAdmin();
  const [type, setType] = useState("mis");
  const [days, setDays] = useState("30");
  const [range, setRange] = useState<{ from?: string; to?: string }>({});
  const [data, setData] = useState<Resp | null>(null);
  const [loading, setLoading] = useState(false);

  const qs = useCallback(() => {
    const p = new URLSearchParams({ type });
    if (range.from || range.to) { if (range.from) p.set("from", range.from); if (range.to) p.set("to", range.to); }
    else p.set("days", days === "all" ? "3650" : days);
    return p;
  }, [type, days, range]);

  useEffect(() => {
    setLoading(true);
    api<Resp>(`/api/reports?${qs()}`).then(setData).catch((e) => toast(e.message, "err")).finally(() => setLoading(false));
  }, [qs, toast]);

  const cols = data?.rows[0] ? Object.keys(data.rows[0]) : [];
  const money = (c: string) => /amount|total|paid|balance|revenue|expenses|profit|cost|value|₹/i.test(c);
  const metricName = (row: Record<string, unknown>, index: number) => {
    const label = row.metric;
    return typeof label === "string" && label.trim() ? label : `Metric ${index + 1}`;
  };
  const metricValue = (metric: string, value: unknown) => {
    if (value === null || value === undefined || value === "") return "—";
    const n = typeof value === "number" ? value : Number(value);
    if (Number.isFinite(n) && metric.includes("₹")) return formatINR(n);
    if (Number.isFinite(n) && metric.includes("(%)")) return `${n}%`;
    return Number.isFinite(n) && typeof value !== "string" ? String(n) : String(value);
  };
  const sum = (c: string) => data?.rows.reduce((s, r) => s + (Number(r[c]) || 0), 0) ?? 0;

  return (
    <div>
      <PageHeader title="MIS Reports" subtitle="Filter by period, preview and export any report to CSV / print.">
        <button className="btn-ghost no-print" onClick={() => window.print()}><Printer size={16} /> Print</button>
        {can("reports", "export") && <button className="btn-primary no-print" onClick={() => downloadFile(`/api/reports?${qs()}&format=csv`, `${type}-report.csv`).catch((e) => toast(e.message, "err"))}><Download size={16} /> Export CSV</button>}
      </PageHeader>

      <div className="no-print mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {(data?.types ?? []).map((t) => (
          <button key={t.id} onClick={() => setType(t.id)} className={`rounded-xl p-3 text-left transition ${type === t.id ? "grad text-white shadow-lg" : "card hover:shadow-md"}`}>
            <p className="text-sm font-bold">{t.name}</p>
            <p className={`text-[11px] ${type === t.id ? "text-white/80" : "text-slate-500"}`}>{t.desc}</p>
          </button>
        ))}
      </div>
      <div className="card no-print mb-4 p-3">
        <DaysFilter value={days} onChange={(d) => { setDays(d); setRange({}); }} from={range.from} to={range.to} onRange={(f, t) => setRange({ from: f, to: t })} />
      </div>

      <div className="card overflow-hidden">
        <div className="grad flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-white">
          <p className="font-bold">{data?.types.find((t) => t.id === type)?.name ?? "MIS Report"} · {data?.from ?? "—"} → {data?.to ?? "—"}</p>
          <p className="text-sm text-white/80">{data?.rows.length ?? 0} rows {loading && "· loading…"}</p>
        </div>
        {type === "mis" && data ? (
          <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.rows.map((r, index) => {
              const label = metricName(r, index);
              return (
                <div key={`${label}-${index}`} className="grad-soft rounded-xl p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
                  <p className="mt-1 text-xl font-black">{metricValue(label, r.value)}</p>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="table-wrap !rounded-none !border-0">
            <table>
              <thead><tr>{cols.map((c) => <th key={c}>{c.replace(/([A-Z])/g, " $1")}</th>)}</tr></thead>
              <tbody>
                {data?.rows.length === 0 && <tr><td colSpan={cols.length || 1} className="py-10 text-center text-slate-400">No data in this period</td></tr>}
                {data?.rows.map((r, i) => (
                  <tr key={i}>{cols.map((c) => <td key={c}>{c === "status" ? <Badge value={r[c]} /> : money(c) && typeof r[c] === "number" ? formatINR(r[c] as number) : String(r[c] ?? "-")}</td>)}</tr>
                ))}
              </tbody>
              {data && data.rows.length > 0 && cols.some(money) && (
                <tfoot className="bg-slate-50 font-bold dark:bg-slate-800/60">
                  <tr>{cols.map((c, i) => <td key={c}>{i === 0 ? "TOTAL" : money(c) && typeof data.rows[0][c] === "number" ? formatINR(sum(c)) : ""}</td>)}</tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
