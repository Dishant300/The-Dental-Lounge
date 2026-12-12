/* eslint-disable @typescript-eslint/no-explicit-any */
import { and, asc, desc, eq, gte, ilike, inArray, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { getTableColumns } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { appointments, patients, payments } from "@/db/schema";
import { HttpError } from "@/lib/auth";
import { RESOURCES, type ResourceDef, type Row } from "@/lib/resources";
import { resolveDateRange } from "@/lib/utils";
import { syncFollowUpAppointment } from "@/lib/follow-up";
import { getAllSettings } from "@/lib/settings";
import { genPatientCode } from "@/lib/clinic-id";

export function getResource(name: string): ResourceDef {
  const def = RESOURCES[name];
  if (!def) throw new HttpError(404, `Unknown resource '${name}'`);
  return def;
}

function columnsOf(def: ResourceDef) {
  return getTableColumns(def.table) as Record<string, PgColumn>;
}

export function coerceRow(def: ResourceDef, input: Row, mode: "create" | "update"): Row {
  const cols = columnsOf(def);
  const out: Row = {};
  const raw = def.beforeWrite ? def.beforeWrite({ ...input }, mode) : { ...input };
  for (const [key, col] of Object.entries(cols)) {
    if (key === "id" || key === "createdAt") continue;
    if (!(key in raw)) continue;
    let v: unknown = raw[key];
    if (typeof v === "string") v = v.trim();
    // Drizzle reports types like "number int32", "object json", "object date".
    const [kind, sub] = String(col.dataType).split(" ");
    const type = sub === "json" ? "json" : kind === "object" && sub === "date" ? "date" : kind === "string" && sub ? `string ${sub}` : kind;
    if (v === "" || v === undefined) {
      if (col.notNull && type === "string") v = col.hasDefault ? undefined : "";
      else v = col.notNull && col.hasDefault ? undefined : null;
    }
    if (v === undefined) continue;
    if (v !== null) {
      switch (type) {
        case "number": {
          const n = Number(v);
          v = isNaN(n) ? null : n;
          break;
        }
        case "boolean":
          v = typeof v === "string" ? ["true", "1", "yes", "y"].includes(v.toLowerCase()) : Boolean(v);
          break;
        case "date":
          v = v instanceof Date ? v : new Date(String(v));
          if (isNaN((v as Date).getTime())) v = null;
          break;
        case "json":
          if (typeof v === "string") {
            try {
              v = JSON.parse(v);
            } catch {
              v = null;
            }
          }
          break;
        default:
          if (col.columnType === "PgDate" || col.columnType === "PgDateString") {
            const s = String(v);
            const d = new Date(s);
            v = isNaN(d.getTime()) ? null : s.length === 10 ? s : d.toISOString().slice(0, 10);
          } else v = String(v);
      }
    }
    out[key] = v;
  }
  return out;
}

export function strip(def: ResourceDef, rows: Row[]) {
  if (!def.hidden?.length) return rows;
  return rows.map((r) => {
    const c = { ...r };
    def.hidden!.forEach((h) => delete c[h]);
    return c;
  });
}

/** Builds the WHERE clause shared by list, export and "Delete All" (search, date range and column filters). */
function buildWhere(name: string, sp: URLSearchParams) {
  const def = getResource(name);
  const cols = columnsOf(def);
  const table = def.table as any;
  const conds: SQL[] = [];

  const q = sp.get("q")?.trim();
  if (q) {
    const parts: SQL[] = def.search.filter((c) => cols[c]).map((c) => ilike(table[c], `%${q}%`));
    // Records linked to a patient (EMR, invoices, quotes, consents…) are also found by the patient's name, phone or ID.
    if (name !== "patients" && cols.patientId) {
      const like = `%${q}%`;
      const matching = db
        .select({ id: patients.id })
        .from(patients)
        .where(
          or(
            ilike(patients.firstName, like),
            ilike(patients.lastName, like),
            ilike(sql`${patients.firstName} || ' ' || coalesce(${patients.lastName}, '')`, like),
            ilike(patients.phone, like),
            ilike(patients.patientCode, like),
          ),
        );
      parts.push(inArray(table.patientId, matching));
    }
    if (parts.length) conds.push(or(...parts)!);
  }

  const { from, to } = resolveDateRange({ days: sp.get("days"), from: sp.get("from"), to: sp.get("to") });
  const dateCol = cols[def.dateCol];
  if (dateCol && (from || sp.get("to") || sp.get("days"))) {
    if (from) conds.push(gte(table[def.dateCol], String(dateCol.dataType) === "object date" ? new Date(from) : from));
    if (to && (sp.get("to") || from)) {
      conds.push(lte(table[def.dateCol], String(dateCol.dataType) === "object date" ? new Date(to + "T23:59:59.999") : to));
    }
  }

  for (const [k, v] of sp.entries()) {
    if (k.startsWith("f_") && v !== "") {
      const c = k.slice(2);
      if (!cols[c]) continue;
      const col = cols[c];
      if (String(col.dataType).startsWith("number")) conds.push(eq(table[c], Number(v)));
      else if (col.dataType === "boolean") conds.push(eq(table[c], v === "true"));
      else conds.push(eq(table[c], v));
    }
  }

  return conds.length ? and(...conds) : undefined;
}

export async function listResource(name: string, sp: URLSearchParams) {
  const def = getResource(name);
  const cols = columnsOf(def);
  const table = def.table as any;
  const where = buildWhere(name, sp);
  const sortKey = sp.get("sort") && cols[sp.get("sort")!] ? sp.get("sort")! : "id";
  const dir = sp.get("dir") === "asc" ? asc : desc;
  const limit = Math.min(parseInt(sp.get("limit") || "50", 10) || 50, 5000);
  const page = Math.max(parseInt(sp.get("page") || "1", 10) || 1, 1);

  const rows: Row[] = await db
    .select()
    .from(table)
    .where(where)
    .orderBy(dir(table[sortKey]))
    .limit(limit)
    .offset((page - 1) * limit);
  const countRows: { count: number }[] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(table)
    .where(where);
  return { data: strip(def, rows), total: Number(countRows[0]?.count ?? 0), page, limit };
}

export async function getOne(name: string, id: number) {
  const def = getResource(name);
  const table = def.table as any;
  const [row] = await db.select().from(table).where(eq(table.id, id));
  if (!row) throw new HttpError(404, "Not found");
  return strip(def, [row as Row])[0];
}

/** New patients get an ID that starts with the clinic's prefix from Settings. */
async function assignPatientCodes(name: string, inputs: Row[]) {
  if (name !== "patients" || inputs.every((r) => r.patientCode)) return;
  const { clinic } = await getAllSettings();
  for (const r of inputs) if (!r.patientCode) r.patientCode = genPatientCode(clinic);
}

export async function createResource(name: string, input: Row) {
  const def = getResource(name);
  input = { ...input };
  await assignPatientCodes(name, [input]);
  const row = coerceRow(def, input, "create");
  const created = (await db.insert(def.table as any).values(row).returning()) as unknown as Row[];
  return strip(def, created)[0];
}

export async function updateResource(name: string, id: number, input: Row) {
  const def = getResource(name);
  const table = def.table as any;
  const row = coerceRow(def, input, "update");
  if (!Object.keys(row).length) return getOne(name, id);
  const updated = (await db.update(table).set(row).where(eq(table.id, id)).returning()) as unknown as Row[];
  if (!updated[0]) throw new HttpError(404, "Not found");
  return strip(def, updated)[0];
}

export async function deleteResource(name: string, id: number) {
  const def = getResource(name);
  const table = def.table as any;
  await db.delete(table).where(eq(table.id, id));
  return { ok: true };
}

/**
 * Deletes every record matching the current search/filters (all records when none are set).
 * `keepIds` protects rows that must never be removed (e.g. the signed-in user).
 */
export async function deleteAllResource(name: string, sp: URLSearchParams, keepIds: number[] = []) {
  const def = getResource(name);
  const table = def.table as any;
  const conds: SQL[] = [];
  const where = buildWhere(name, sp);
  if (where) conds.push(where);
  if (keepIds.length) conds.push(sql`${table.id} not in (${sql.join(keepIds.map((id) => sql`${id}`), sql`, `)})`);
  const finalWhere = conds.length ? and(...conds) : undefined;

  const targets = (await db.select().from(table).where(finalWhere)) as Row[];
  if (!targets.length) return { ok: true, deleted: 0 };
  const ids = targets.map((r) => Number(r.id));

  // Keep linked data consistent, exactly like single-record deletes do.
  if (name === "invoices") {
    for (let i = 0; i < ids.length; i += 500) await db.delete(payments).where(inArray(payments.invoiceId, ids.slice(i, i + 500)));
  }
  if (name === "treatment-records") {
    const apptIds = targets.map((r) => Number(r.followUpAppointmentId)).filter(Boolean);
    for (let i = 0; i < apptIds.length; i += 500) {
      await db
        .update(appointments)
        .set({ status: "cancelled", notes: "Auto-scheduled follow-up — cancelled because the clinical record was deleted" })
        .where(and(inArray(appointments.id, apptIds.slice(i, i + 500)), ne(appointments.status, "completed")));
    }
  }
  let deleted = 0;
  for (let i = 0; i < ids.length; i += 500) {
    const chunk = ids.slice(i, i + 500);
    await db.delete(table).where(inArray(table.id, chunk));
    deleted += chunk.length;
  }
  return { ok: true, deleted };
}

export async function bulkCreate(name: string, inputs: Row[]) {
  const def = getResource(name);
  const results = { inserted: 0, failed: 0, errors: [] as string[] };
  inputs = inputs.map((r) => ({ ...r }));
  await assignPatientCodes(name, inputs);
  for (let i = 0; i < inputs.length; i++) {
    try {
      const row = coerceRow(def, inputs[i], "create");
      const inserted = (await db.insert(def.table as any).values(row).returning()) as unknown as Row[];
      if (name === "treatment-records" && inserted[0]) await syncFollowUpAppointment(inserted[0]);
      results.inserted++;
    } catch (e) {
      results.failed++;
      if (results.errors.length < 20) results.errors.push(`Row ${i + 2}: ${e instanceof Error ? e.message : "error"}`);
    }
  }
  return results;
}

export function resourceColumns(name: string) {
  const def = getResource(name);
  return Object.keys(columnsOf(def)).filter((c) => !["id", "createdAt", ...(def.hidden ?? [])].includes(c));
}
