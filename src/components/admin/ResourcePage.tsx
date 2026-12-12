"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Plus, Upload, Download, Pencil, Trash2, Search, RefreshCw, FileDown, AlertTriangle } from "lucide-react";
import { api, useAdmin, downloadFile } from "@/components/admin/context";
import { Badge, DaysFilter, Modal, PageHeader, fmtDate } from "@/components/admin/ui";
import { MultiSelect } from "@/components/admin/MultiSelect";
import { PatientSearchField, type SearchPatient } from "@/components/admin/PatientSearchField";
import { formatINR } from "@/lib/utils";

export type Row = Record<string, unknown> & { id: number };
export type Option = { value: string | number; label: string };
export type Field = {
  key: string;
  label: string;
  type?: "text" | "number" | "date" | "select" | "multiselect" | "textarea" | "boolean" | "email" | "tel" | "time" | "password" | "money" | "items" | "custom";
  options?: (string | Option)[];
  lookup?: string;
  required?: boolean;
  span?: 2;
  hideInTable?: boolean;
  hideInForm?: boolean;
  render?: (row: Row, lookups: Record<string, Map<number, string>>) => ReactNode;
  renderInput?: (value: unknown, set: (v: unknown) => void, form: Record<string, unknown>, patch: (values: Record<string, unknown>) => void) => ReactNode;
  default?: unknown;
  badge?: boolean;
  placeholder?: string;
  /** For "items" fields: lookup key whose rows (name, price) can be added as line items */
  catalog?: string;
};
export type Lookup = { resource: string; label: (r: Row) => string; sub?: (r: Row) => string };
export type ResourceConfig = {
  resource: string;
  module: string;
  title: string;
  subtitle?: string;
  fields: Field[];
  lookups?: Record<string, Lookup>;
  filters?: { key: string; label: string; options: (string | Option)[] }[];
  dateFilter?: boolean;
  defaultDays?: string;
  rowActions?: (row: Row, h: { refresh: () => void; edit: (r: Row) => void; lookups: Record<string, Map<number, string>> }) => ReactNode;
  headerActions?: ReactNode;
  createLabel?: string;
  onBeforeSave?: (form: Record<string, unknown>) => Record<string, unknown>;
  /** Return extra field values to set when a field changes (e.g. age from date of birth) */
  onFieldChange?: (key: string, value: unknown, form: Record<string, unknown>, rows: Record<string, Row[]>) => Record<string, unknown> | void;
  onSaveStart?: (form: Record<string, unknown>, editing: Row | null) => unknown;
  onSaveComplete?: (result: Row, form: Record<string, unknown>, editing: Row | null, context: unknown) => void | Promise<void>;
  onSaveFailure?: (context: unknown) => void;
  fixedFilters?: Record<string, string>;
  /** Opens the "create" form pre-filled with these values whenever `key` changes (e.g. EMR opened from an appointment). */
  autoCreate?: { key: string; values: Record<string, unknown> } | null;
  /** Content shown between the header and the filters (e.g. a context banner). */
  banner?: ReactNode;
};

type ItemRow = { description: string; qty: number; rate: number; amount: number };

export function ResourcePage(cfg: ResourceConfig) {
  const { can, toast, user } = useAdmin();
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [days, setDays] = useState(cfg.defaultDays ?? "all");
  const [range, setRange] = useState<{ from?: string; to?: string }>({});
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Row | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [modal, setModal] = useState<"none" | "form" | "bulk" | "deleteAll">("none");
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [lookups, setLookups] = useState<Record<string, Map<number, string>>>({});
  const [lookupOpts, setLookupOpts] = useState<Record<string, Option[]>>({});
  const [lookupRows, setLookupRows] = useState<Record<string, Row[]>>({});
  const [bulkResult, setBulkResult] = useState<{ inserted: number; failed: number; errors: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const limit = 25;

  const fixedKey = JSON.stringify(cfg.fixedFilters ?? {});
  const params = useMemo(() => {
    const p = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (q) p.set("q", q);
    if (cfg.dateFilter) {
      if (range.from || range.to) {
        if (range.from) p.set("from", range.from);
        if (range.to) p.set("to", range.to);
      } else if (days !== "all") p.set("days", days);
    }
    Object.entries(filters).forEach(([k, v]) => v && p.set(`f_${k}`, v));
    Object.entries(JSON.parse(fixedKey) as Record<string, string>).forEach(([k, v]) => v && p.set(`f_${k}`, v));
    return p;
  }, [page, q, days, range, filters, cfg.dateFilter, fixedKey]);

  const refresh = useCallback(() => {
    setLoading(true);
    api<{ data: Row[]; total: number }>(`/api/${cfg.resource}?${params}`)
      .then((d) => { setRows(d.data); setTotal(d.total); })
      .catch((e) => toast(e.message, "err"))
      .finally(() => setLoading(false));
  }, [cfg.resource, params, toast]);

  useEffect(() => { refresh(); }, [refresh]);

  const loadLookups = useCallback(() => {
    if (!cfg.lookups) return;
    Object.entries(cfg.lookups).forEach(([key, lk]) => {
      api<{ data: Row[] }>(`/api/${lk.resource}?limit=2000&sort=id&dir=asc`).then((d) => {
        const m = new Map<number, string>();
        const opts: Option[] = [];
        d.data.forEach((r) => { m.set(r.id, lk.label(r)); opts.push({ value: r.id, label: lk.label(r) + (lk.sub ? ` (${lk.sub(r)})` : "") }); });
        setLookups((l) => ({ ...l, [key]: m }));
        setLookupOpts((l) => ({ ...l, [key]: opts }));
        setLookupRows((l) => ({ ...l, [key]: d.data }));
      }).catch(() => {});
    });
  }, [cfg.lookups]);
  useEffect(() => { loadLookups(); }, [loadLookups]);

  const openCreate = () => {
    const f: Record<string, unknown> = {};
    cfg.fields.forEach((fl) => { if (fl.default !== undefined) f[fl.key] = typeof fl.default === "function" ? fl.default() : fl.default; });
    setForm(f); setEditing(null); setModal("form");
  };
  const autoKey = useRef<string | null>(null);
  useEffect(() => {
    if (!cfg.autoCreate || autoKey.current === cfg.autoCreate.key) return;
    autoKey.current = cfg.autoCreate.key;
    const f: Record<string, unknown> = {};
    cfg.fields.forEach((fl) => { if (fl.default !== undefined) f[fl.key] = typeof fl.default === "function" ? fl.default() : fl.default; });
    Object.entries(cfg.autoCreate.values).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") f[k] = v; });
    setForm(f); setEditing(null); setModal("form");
  }, [cfg.autoCreate, cfg.fields]);
  const openEdit = (r: Row) => {
    const f: Record<string, unknown> = {};
    cfg.fields.forEach((fl) => { if (!fl.hideInForm && fl.type !== "password") f[fl.key] = r[fl.key] ?? (fl.type === "boolean" ? false : fl.type === "multiselect" ? [] : ""); });
    setForm(f); setEditing(r); setModal("form");
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const body = cfg.onBeforeSave ? cfg.onBeforeSave({ ...form }) : form;
    // Synchronously reserve pop-up tabs from the Save click, before any async request.
    const saveContext = cfg.onSaveStart?.(body, editing);
    setBusy(true);
    try {
      const result = editing
        ? await api<Record<string, unknown>>(`/api/${cfg.resource}/${editing.id}`, { method: "PUT", json: body })
        : await api<Record<string, unknown>>(`/api/${cfg.resource}`, { method: "POST", json: body });
      if (cfg.onSaveComplete) await cfg.onSaveComplete(result as Row, body, editing, saveContext);
      if (cfg.resource === "treatment-records" && result.followUpAppointmentId) {
        toast(`Clinical entry saved · follow-up appointment scheduled for ${String(result.followUpDate)} at ${String(result.followUpTime ?? "10:00")}`);
      } else {
        toast(editing ? "Updated successfully" : "Created successfully");
      }
      setModal("none"); refresh(); loadLookups();
    } catch (err) {
      cfg.onSaveFailure?.(saveContext);
      toast((err as Error).message, "err");
    } finally { setBusy(false); }
  }
  async function remove(r: Row) {
    if (!confirm("Delete this record? This cannot be undone.")) return;
    try { await api(`/api/${cfg.resource}/${r.id}`, { method: "DELETE" }); toast("Deleted"); refresh(); } catch (err) { toast((err as Error).message, "err"); }
  }
  const isFiltered = Boolean(q) || Object.values(filters).some(Boolean) || (cfg.dateFilter && (days !== "all" || Boolean(range.from || range.to)));
  async function deleteAll() {
    if (deleteConfirm.trim().toUpperCase() !== "DELETE") return toast("Type DELETE to confirm", "err");
    setBusy(true);
    try {
      const p = new URLSearchParams(params);
      p.delete("page"); p.delete("limit"); p.set("confirm", "DELETE");
      const r = await api<{ deleted: number }>(`/api/${cfg.resource}?${p}`, { method: "DELETE" });
      toast(`Deleted ${r.deleted} record${r.deleted === 1 ? "" : "s"}`);
      setModal("none"); setPage(1); refresh(); loadLookups();
    } catch (err) { toast((err as Error).message, "err"); } finally { setBusy(false); }
  }
  async function bulkUpload() {
    const f = fileRef.current?.files?.[0];
    if (!f) return toast("Choose a CSV file first", "err");
    setBusy(true);
    try {
      const fd = new FormData(); fd.append("file", f);
      const r = await api<{ inserted: number; failed: number; errors: string[] }>(`/api/${cfg.resource}/bulk`, { method: "POST", body: fd });
      setBulkResult(r); toast(`Imported ${r.inserted} rows`); refresh();
    } catch (err) { toast((err as Error).message, "err"); } finally { setBusy(false); }
  }

  const exportUrl = `/api/${cfg.resource}?${new URLSearchParams({ ...Object.fromEntries(params), format: "csv" })}`;
  const tableFields = cfg.fields.filter((f) => !f.hideInTable && f.type !== "password");
  const pages = Math.max(1, Math.ceil(total / limit));
  const patientFilterKey = cfg.lookups?.patients ? cfg.fields.find((f) => f.lookup === "patients")?.key : undefined;

  const renderCell = (f: Field, r: Row) => {
    if (f.render) return f.render(r, lookups);
    const v = r[f.key];
    if (f.type === "multiselect") {
      const ids = Array.isArray(v) ? v : v ? [v] : [];
      const names = ids.map((x) => (f.lookup ? lookups[f.lookup]?.get(Number(x)) ?? `#${x}` : String(x)));
      return names.length ? names.join(", ") : "-";
    }
    if (f.lookup) return lookups[f.lookup]?.get(Number(v)) ?? (v ? `#${v}` : "-");
    if (f.badge) return <Badge value={v} />;
    if (f.type === "boolean") return v ? <span className="text-emerald-500 font-bold">Yes</span> : <span className="text-slate-400">No</span>;
    if (f.type === "money") return <span className="font-semibold">{formatINR(v as number)}</span>;
    if (f.type === "date") return fmtDate(v);
    if (f.type === "items") return `${(v as ItemRow[])?.length ?? 0} item(s)`;
    if (f.type === "textarea") return <span className="line-clamp-1 max-w-[220px] block" title={String(v ?? "")}>{String(v ?? "-")}</span>;
    return v === null || v === undefined || v === "" ? "-" : String(v);
  };

  const renderInput = (f: Field) => {
    const v = form[f.key];
    const set = (val: unknown) =>
      setForm((s) => {
        const next = { ...s, [f.key]: val };
        const patch = cfg.onFieldChange?.(f.key, val, next, lookupRows);
        return patch ? { ...next, ...patch } : next;
      });
    const opts = (f.lookup ? lookupOpts[f.lookup] ?? [] : f.options ?? []).map((o) => (typeof o === "string" ? { value: o, label: o } : o));
    const patch = (values: Record<string, unknown>) =>
      setForm((s) => {
        let next = { ...s, ...values };
        for (const [k, val] of Object.entries(values)) {
          const extra = cfg.onFieldChange?.(k, val, next, lookupRows);
          if (extra) next = { ...next, ...extra, ...values };
        }
        return next;
      });
    if (f.renderInput) return f.renderInput(v, set, form, patch);
    if (f.lookup === "patients") {
      return (
        <PatientSearchField
          value={v as string | number | null | undefined}
          patients={(lookupRows.patients as SearchPatient[] | undefined) ?? undefined}
          required={f.required}
          ariaLabel={f.label}
          onChange={(pid) => set(pid)}
          onPatientCreated={() => loadLookups()}
        />
      );
    }
    switch (f.type) {
      case "select":
        return (
          <select className="input" required={f.required} value={String(v ?? "")} onChange={(e) => set(e.target.value)}>
            <option value="">— Select —</option>
            {opts.map((o) => <option key={String(o.value)} value={String(o.value)}>{o.label}</option>)}
          </select>
        );
      case "multiselect":
        return <MultiSelect options={opts} value={v} required={f.required} onChange={(vals) => set(vals)} />;
      case "textarea":
        return <textarea className="input" rows={3} required={f.required} value={String(v ?? "")} onChange={(e) => set(e.target.value)} placeholder={f.placeholder} />;
      case "boolean":
        return (
          <label className="flex h-[38px] items-center gap-2 text-sm font-medium"><input type="checkbox" className="h-4 w-4" checked={Boolean(v)} onChange={(e) => set(e.target.checked)} /> {f.label}</label>
        );
      case "items": {
        const items = (Array.isArray(v) ? v : []) as ItemRow[];
        const upd = (i: number, k: keyof ItemRow, val: string) => {
          const n = items.map((it, idx) => (idx === i ? { ...it, [k]: k === "description" ? val : Number(val) } : it));
          n[i].amount = n[i].qty * n[i].rate; set(n);
        };
        return (
          <div className="space-y-2">
            {items.map((it, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 rounded-xl border border-slate-100 p-2 dark:border-slate-800 sm:border-0 sm:p-0">
                <input className="input col-span-12 sm:col-span-6" placeholder="Description" aria-label="Description" value={it.description} onChange={(e) => upd(i, "description", e.target.value)} />
                <input className="input col-span-4 sm:col-span-2" type="number" min={0} placeholder="Qty" aria-label="Quantity" value={it.qty} onChange={(e) => upd(i, "qty", e.target.value)} />
                <input className="input col-span-4 sm:col-span-2" type="number" min={0} placeholder="Rate" aria-label="Rate" value={it.rate} onChange={(e) => upd(i, "rate", e.target.value)} />
                <div className="col-span-3 grid place-items-center text-xs font-bold sm:col-span-1">{formatINR(it.amount)}</div>
                <button type="button" aria-label="Remove line" className="col-span-1 grid place-items-center text-rose-500" onClick={() => set(items.filter((_, idx) => idx !== i))}><Trash2 size={16} /></button>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              {f.catalog && (
                <select className="input w-full text-xs sm:!w-auto" value="" onChange={(e) => {
                  const r = (lookupRows[f.catalog!] ?? []).find((x) => x.id === Number(e.target.value));
                  if (r) set([...items, { description: String(r.name), qty: 1, rate: Number(r.price) || 0, amount: Number(r.price) || 0 }]);
                }}>
                  <option value="">+ Add treatment from catalog…</option>
                  {(lookupRows[f.catalog] ?? []).map((r) => <option key={r.id} value={r.id}>{String(r.name)} — {formatINR(r.price as number)}</option>)}
                </select>
              )}
              <button type="button" className="btn-ghost text-xs" onClick={() => set([...items, { description: "", qty: 1, rate: 0, amount: 0 }])}><Plus size={14} /> Add custom line</button>
            </div>
            <p className="text-right text-sm font-bold">Subtotal: {formatINR(items.reduce((s, i) => s + i.amount, 0))}</p>
          </div>
        );
      }
      default:
        return (
          <input
            className="input"
            type={f.type === "money" ? "number" : f.type ?? "text"}
            step={f.type === "money" || f.type === "number" ? "any" : undefined}
            required={f.required}
            placeholder={f.placeholder}
            value={v === null || v === undefined ? "" : String(v)}
            onChange={(e) => set(e.target.value)}
          />
        );
    }
  };

  return (
    <div>
      <PageHeader title={cfg.title} subtitle={cfg.subtitle}>
        {cfg.headerActions}
        <button className="btn-ghost" onClick={refresh}><RefreshCw size={16} className={loading ? "animate-spin" : ""} /></button>
        {can(cfg.module, "export") && <button className="btn-ghost" onClick={() => downloadFile(exportUrl, `${cfg.resource}-export.csv`).catch((e) => toast(e.message, "err"))}><Download size={16} /> Export CSV</button>}
        {can(cfg.module, "create") && <button className="btn-ghost" onClick={() => { setBulkResult(null); setModal("bulk"); }}><Upload size={16} /> Bulk Upload</button>}
        {user.canDeleteAll && can(cfg.module, "delete") && total > 0 && (
          <button className="btn-ghost !text-rose-600 hover:!bg-rose-50 dark:!text-rose-400 dark:hover:!bg-rose-950/30" onClick={() => { setDeleteConfirm(""); setModal("deleteAll"); }}>
            <Trash2 size={16} /> Delete All
          </button>
        )}
        {can(cfg.module, "create") && <button className="btn-primary" onClick={openCreate}><Plus size={16} /> {cfg.createLabel ?? "Add New"}</button>}
      </PageHeader>

      {cfg.banner}

      <div className="card mb-4 flex flex-wrap items-center gap-2 p-3 sm:gap-3">
        <div className="relative w-full min-w-0 sm:w-auto sm:min-w-[180px] sm:flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input !pl-9" placeholder="Search…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        </div>
        {patientFilterKey && !cfg.fixedFilters?.[patientFilterKey] && (
          <PatientSearchField
            className="w-full min-w-0 sm:w-64"
            value={filters[patientFilterKey] ?? ""}
            patients={(lookupRows.patients as SearchPatient[] | undefined) ?? undefined}
            emptyLabel="All Patients"
            placeholder="Filter by patient…"
            allowCreate={false}
            showLookupButton={false}
            ariaLabel="Filter by patient"
            onChange={(pid) => { setFilters((s) => ({ ...s, [patientFilterKey]: pid })); setPage(1); }}
          />
        )}
        {cfg.filters?.map((fl) => (
          <select key={fl.key} className="input min-w-0 flex-1 sm:!w-auto sm:flex-none" value={filters[fl.key] ?? ""} onChange={(e) => { setFilters((s) => ({ ...s, [fl.key]: e.target.value })); setPage(1); }}>
            <option value="">All {fl.label}</option>
            {fl.options.map((o) => { const op = typeof o === "string" ? { value: o, label: o } : o; return <option key={String(op.value)} value={String(op.value)}>{op.label}</option>; })}
          </select>
        ))}
        {cfg.dateFilter && <DaysFilter value={days} onChange={(d) => { setDays(d); setRange({}); setPage(1); }} from={range.from} to={range.to} onRange={(f, t) => { setRange({ from: f, to: t }); setPage(1); }} />}
      </div>

      {/* Phones: each record is a readable card instead of a wide table */}
      <div className="space-y-3 md:hidden">
        {rows.length === 0 && <div className="card py-10 text-center text-sm text-slate-400">{loading ? "Loading…" : "No records found"}</div>}
        {rows.map((r) => (
          <div key={r.id} className="card p-4">
            <dl className="grid grid-cols-[minmax(0,40%)_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
              {tableFields.map((f) => (
                <div key={f.key} className="contents">
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-slate-400">{f.label}</dt>
                  <dd className="min-w-0 break-words text-slate-700 dark:text-slate-200">{renderCell(f, r)}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-3 flex flex-wrap items-center justify-end gap-1 border-t border-slate-100 pt-3 dark:border-slate-800">
              {cfg.rowActions?.(r, { refresh, edit: openEdit, lookups })}
              {can(cfg.module, "edit") && <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" title="Edit" aria-label="Edit" onClick={() => openEdit(r)}><Pencil size={16} /></button>}
              {can(cfg.module, "delete") && <button className="rounded-lg p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30" title="Delete" aria-label="Delete" onClick={() => remove(r)}><Trash2 size={16} /></button>}
            </div>
          </div>
        ))}
      </div>

      <div className="table-wrap card hidden md:block">
        <table className="min-w-[640px]">
          <thead>
            <tr>
              {tableFields.map((f) => <th key={f.key}>{f.label}</th>)}
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={tableFields.length + 1} className="py-12 text-center text-slate-400">{loading ? "Loading…" : "No records found"}</td></tr>
            )}
            {rows.map((r) => (
              <tr key={r.id}>
                {tableFields.map((f) => <td key={f.key}>{renderCell(f, r)}</td>)}
                <td>
                  <div className="flex items-center justify-end gap-1">
                    {cfg.rowActions?.(r, { refresh, edit: openEdit, lookups })}
                    {can(cfg.module, "edit") && <button className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" title="Edit" onClick={() => openEdit(r)}><Pencil size={16} /></button>}
                    {can(cfg.module, "delete") && <button className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30" title="Delete" onClick={() => remove(r)}><Trash2 size={16} /></button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
        <span>{total} record(s) · Page {page} of {pages}</span>
        <div className="flex gap-2">
          <button className="btn-ghost !py-1" disabled={page <= 1} onClick={() => setPage(page - 1)}>Prev</button>
          <button className="btn-ghost !py-1" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      </div>

      <Modal open={modal === "form"} onClose={() => setModal("none")} title={editing ? `Edit ${cfg.title}` : `New ${cfg.title}`} wide={cfg.fields.some((f) => f.type === "items")}>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          {cfg.fields.filter((f) => !f.hideInForm).map((f) => (
            <div key={f.key} className={`min-w-0 ${f.span === 2 || f.type === "textarea" || f.type === "items" ? "sm:col-span-2" : ""}`}>
              {f.type !== "boolean" && <label className="label">{f.label}{f.required && " *"}</label>}
              {renderInput(f)}
            </div>
          ))}
          <div className="flex flex-col-reverse gap-2 sm:col-span-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn-ghost" onClick={() => setModal("none")}>Cancel</button>
            <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : editing ? "Save Changes" : "Create"}</button>
          </div>
        </form>
      </Modal>

      <Modal open={modal === "deleteAll"} onClose={() => !busy && setModal("none")} title={`Delete All – ${cfg.title}`}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); deleteAll(); }}>
          <div className="flex gap-3 rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">
            <AlertTriangle size={20} className="shrink-0" />
            <div>
              <p className="font-bold">
                This permanently deletes {total} {isFiltered ? "record(s) matching your current search and filters" : `record(s) – every entry on this page`}.
              </p>
              <p className="mt-1 text-xs">This cannot be undone. Export a CSV first if you may need this data later.{cfg.resource === "users" ? " Your own account is never deleted." : ""}</p>
            </div>
          </div>
          <div>
            <label className="label">Type <span className="font-mono font-black">DELETE</span> to confirm</label>
            <input className="input" autoFocus value={deleteConfirm} onChange={(e) => setDeleteConfirm(e.target.value)} placeholder="DELETE" />
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn-ghost" onClick={() => setModal("none")} disabled={busy}>Cancel</button>
            <button className="btn-danger" disabled={busy || deleteConfirm.trim().toUpperCase() !== "DELETE"}>
              <Trash2 size={16} /> {busy ? "Deleting…" : `Delete ${total} record(s)`}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={modal === "bulk"} onClose={() => setModal("none")} title={`Bulk Upload – ${cfg.title}`}>
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">Upload a CSV file. Column headers must match the field names. Download the template to get started.</p>
          <button className="btn-ghost" onClick={() => downloadFile(`/api/${cfg.resource}?template=1`, `${cfg.resource}-template.csv`).catch((e) => toast(e.message, "err"))}><FileDown size={16} /> Download CSV Template</button>
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="input" />
          {bulkResult && (
            <div className="rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800">
              <p className="font-bold text-emerald-600">✓ {bulkResult.inserted} inserted</p>
              {bulkResult.failed > 0 && <p className="font-bold text-rose-500">✗ {bulkResult.failed} failed</p>}
              <ul className="mt-2 max-h-40 list-disc overflow-y-auto pl-5 text-xs text-slate-500">{bulkResult.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
            </div>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button className="btn-ghost" onClick={() => setModal("none")}>Close</button>
            <button className="btn-primary" disabled={busy} onClick={bulkUpload}><Upload size={16} /> {busy ? "Uploading…" : "Upload"}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
