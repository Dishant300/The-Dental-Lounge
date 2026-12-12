import { and, gte, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { appointments, expenses, invoices, patients, payments, treatmentRecords } from "@/db/schema";
import { handleError, requirePermission } from "@/lib/auth";
import { resolveDateRange, todayStr, addDays } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const user = await requirePermission("analytics", "view");
    const fin = user.canViewFinance;
    const sp = new URL(req.url).searchParams;
    const { from: f, to } = resolveDateRange({ days: sp.get("days") || "90", from: sp.get("from"), to: sp.get("to") });
    const from = f ?? todayStr(addDays(new Date(), -89));

    const [revenueByMonth, expenseByMonth, apptByDay, apptStatus, treatmentMix, sources, peakHours, newPatients, paymentMethods, topPatients] =
      await Promise.all([
        db.select({ m: sql<string>`to_char(${payments.date}::date,'YYYY-MM')`, v: sql<number>`sum(amount)::float` }).from(payments).where(and(gte(payments.date, from), lte(payments.date, to))).groupBy(sql`1`).orderBy(sql`1`),
        db.select({ m: sql<string>`to_char(${expenses.date}::date,'YYYY-MM')`, v: sql<number>`sum(amount)::float` }).from(expenses).where(and(gte(expenses.date, from), lte(expenses.date, to))).groupBy(sql`1`).orderBy(sql`1`),
        db.select({ d: sql<string>`to_char(${appointments.date}::date,'Dy')`, dow: sql<number>`extract(isodow from ${appointments.date}::date)::int`, v: sql<number>`count(*)::int` }).from(appointments).where(and(gte(appointments.date, from), lte(appointments.date, to))).groupBy(sql`1,2`).orderBy(sql`2`),
        db.select({ k: appointments.status, v: sql<number>`count(*)::int` }).from(appointments).where(and(gte(appointments.date, from), lte(appointments.date, to))).groupBy(appointments.status),
        db.select({ k: treatmentRecords.treatmentName, v: sql<number>`count(*)::int`, rev: sql<number>`coalesce(sum(cost),0)::float` }).from(treatmentRecords).where(and(gte(treatmentRecords.date, from), lte(treatmentRecords.date, to))).groupBy(treatmentRecords.treatmentName).orderBy(sql`2 desc`).limit(8),
        db.select({ k: appointments.source, v: sql<number>`count(*)::int` }).from(appointments).where(and(gte(appointments.date, from), lte(appointments.date, to))).groupBy(appointments.source),
        db.select({ k: sql<string>`split_part(${appointments.time},':',1)`, v: sql<number>`count(*)::int` }).from(appointments).where(and(gte(appointments.date, from), lte(appointments.date, to))).groupBy(sql`1`).orderBy(sql`1`),
        db.select({ m: sql<string>`to_char(${patients.createdAt},'YYYY-MM')`, v: sql<number>`count(*)::int` }).from(patients).where(gte(patients.createdAt, new Date(from))).groupBy(sql`1`).orderBy(sql`1`),
        db.select({ k: payments.method, v: sql<number>`sum(amount)::float` }).from(payments).where(and(gte(payments.date, from), lte(payments.date, to))).groupBy(payments.method),
        db.select({ patientId: invoices.patientId, name: sql<string>`(select first_name || ' ' || coalesce(last_name,'') from patients where id = ${invoices.patientId})`, v: sql<number>`sum(total)::float` }).from(invoices).where(and(gte(invoices.date, from), lte(invoices.date, to))).groupBy(invoices.patientId).orderBy(sql`3 desc`).limit(5),
      ]);

    const months = Array.from(new Set([...revenueByMonth.map((r) => r.m), ...expenseByMonth.map((r) => r.m)])).sort();
    const finance = months.map((m) => {
      const rev = revenueByMonth.find((r) => r.m === m)?.v ?? 0;
      const exp = expenseByMonth.find((r) => r.m === m)?.v ?? 0;
      return { month: m, revenue: rev, expenses: exp, profit: rev - exp };
    });
    const totals = {
      revenue: fin ? revenueByMonth.reduce((s, r) => s + r.v, 0) : null,
      expenses: fin ? expenseByMonth.reduce((s, r) => s + r.v, 0) : null,
      appointments: apptStatus.reduce((s, r) => s + r.v, 0),
      completed: apptStatus.find((r) => r.k === "completed")?.v ?? 0,
      cancelled: apptStatus.find((r) => r.k === "cancelled")?.v ?? 0,
      newPatients: newPatients.reduce((s, r) => s + r.v, 0),
    };
    // Revenue and expense figures are only sent to the Super Admin and Admins.
    return Response.json({
      range: { from, to },
      canViewFinance: fin,
      finance: fin ? finance : [],
      apptByDay,
      apptStatus,
      treatmentMix: fin ? treatmentMix : treatmentMix.map(({ k, v }) => ({ k, v })),
      sources,
      peakHours,
      newPatients,
      paymentMethods: fin ? paymentMethods : [],
      topPatients: fin ? topPatients : [],
      totals,
    });
  } catch (e) {
    return handleError(e);
  }
}
