import { and, gte, lte, sql, eq, desc } from "drizzle-orm";
import { db } from "@/db";
import { appointments, expenses, inventory, invoices, patients, payments, treatmentRecords, notifications, patientConsents } from "@/db/schema";
import { HttpError, handleError, requirePermission } from "@/lib/auth";
import { resolveDateRange, toCSV, todayStr, addDays } from "@/lib/utils";
import { summarizeAllDatesForPatient } from "@/lib/progress-notes";

export const dynamic = "force-dynamic";

const REPORT_TYPES = [
  { id: "mis", name: "MIS Summary", desc: "Key clinic metrics for the period" },
  { id: "revenue", name: "Revenue / Collections", desc: "Payments received by date & method" },
  { id: "outstanding", name: "Outstanding Dues", desc: "Unpaid & partially paid invoices" },
  { id: "appointments", name: "Appointments", desc: "All appointments with status" },
  { id: "patients", name: "New Patients", desc: "Patient registrations" },
  { id: "treatments", name: "Treatment Performed", desc: "Procedures done (EMR)" },
  { id: "progress-by-date", name: "Visit Date-wise Progress Note", desc: "Clinical notes grouped by visit date" },
  { id: "progress-summary", name: "All Dates Progress Summary", desc: "Consolidated per-patient clinical summary" },
  { id: "expenses", name: "Expenses", desc: "Clinic expenses by category" },
  { id: "pnl", name: "Profit & Loss", desc: "Revenue vs expenses per day" },
  { id: "inventory", name: "Inventory Status", desc: "Stock & reorder alerts" },
  { id: "notifications", name: "Communication Log", desc: "Email / WhatsApp sent" },
  { id: "consents", name: "Consent Forms", desc: "Signed & pending consents" },
] as const;

/** Reports that are entirely revenue / expense data: Super Admin and Admins only. */
const FINANCE_REPORTS = new Set(["revenue", "expenses", "pnl"]);

export async function GET(req: Request) {
  try {
    const sp = new URL(req.url).searchParams;
    const format = sp.get("format");
    const user = await requirePermission("reports", format === "csv" ? "export" : "view");
    const fin = user.canViewFinance;
    const type = sp.get("type") || "mis";
    if (!fin && FINANCE_REPORTS.has(type)) throw new HttpError(403, "Only the Super Admin and Admins can view revenue and expense reports");
    const { from: f, to } = resolveDateRange({ days: sp.get("days") || "30", from: sp.get("from"), to: sp.get("to") });
    const from = f ?? todayStr(addDays(new Date(), -29));
    const rawRows = await buildReport(type, from, to, fin);
    const rows = rawRows.map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, value === undefined ? null : value])));
    if (format === "csv") {
      return new Response(toCSV(rows as Record<string, unknown>[]), {
        headers: { "Content-Type": "text/csv", "Content-Disposition": `attachment; filename="${type}-report-${from}-to-${to}.csv"` },
      });
    }
    return Response.json({ type, from, to, rows, types: fin ? REPORT_TYPES : REPORT_TYPES.filter((t) => !FINANCE_REPORTS.has(t.id)) });
  } catch (e) {
    return handleError(e);
  }
}

const pname = sql<string>`(select first_name || ' ' || coalesce(last_name,'') from patients where patients.id = patient_id)`;

async function buildReport(type: string, from: string, to: string, fin: boolean): Promise<Record<string, unknown>[]> {
  switch (type) {
    case "revenue":
      return db
        .select({ date: payments.date, patient: pname, amount: payments.amount, method: payments.method, reference: payments.reference, invoiceId: payments.invoiceId })
        .from(payments)
        .where(and(gte(payments.date, from), lte(payments.date, to)))
        .orderBy(desc(payments.date));
    case "outstanding":
      return db
        .select({ invoiceNo: invoices.invoiceNo, date: invoices.date, patient: pname, total: invoices.total, paid: invoices.paid, balance: sql<number>`(total - paid)::float`, status: invoices.status })
        .from(invoices)
        .where(and(sql`${invoices.status} <> 'paid'`, gte(invoices.date, from), lte(invoices.date, to)))
        .orderBy(desc(invoices.date));
    case "appointments":
      return db
        .select({ date: appointments.date, time: appointments.time, patient: appointments.patientName, phone: appointments.phone, treatment: appointments.treatmentType, status: appointments.status, source: appointments.source, dentist: appointments.dentist })
        .from(appointments)
        .where(and(gte(appointments.date, from), lte(appointments.date, to)))
        .orderBy(desc(appointments.date), appointments.time);
    case "patients":
      return db
        .select({ registered: sql<string>`to_char(${patients.createdAt},'YYYY-MM-DD')`, code: patients.patientCode, name: sql<string>`first_name || ' ' || coalesce(last_name,'')`, phone: patients.phone, email: patients.email, gender: patients.gender, age: patients.age, city: patients.city, source: patients.source })
        .from(patients)
        .where(and(gte(patients.createdAt, new Date(from)), lte(patients.createdAt, new Date(to + "T23:59:59"))))
        .orderBy(desc(patients.createdAt));
    case "treatments":
      return db
        .select({ date: treatmentRecords.date, patient: pname, treatment: treatmentRecords.treatmentName, tooth: treatmentRecords.toothNumbers, diagnosis: treatmentRecords.diagnosis, status: treatmentRecords.status, cost: treatmentRecords.cost, dentist: treatmentRecords.dentist })
        .from(treatmentRecords)
        .where(and(gte(treatmentRecords.date, from), lte(treatmentRecords.date, to)))
        .orderBy(desc(treatmentRecords.date));
    case "progress-by-date":
      return db
        .select({
          visitDate: treatmentRecords.date,
          patient: pname,
          procedure: treatmentRecords.treatmentName,
          tooth: treatmentRecords.toothNumbers,
          chiefComplaint: treatmentRecords.chiefComplaint,
          diagnosis: treatmentRecords.diagnosis,
          progressNotes: treatmentRecords.procedureNotes,
          prescription: treatmentRecords.prescription,
          status: treatmentRecords.status,
          followUpDate: treatmentRecords.followUpDate,
          dentist: treatmentRecords.dentist,
          cost: treatmentRecords.cost,
        })
        .from(treatmentRecords)
        .where(and(gte(treatmentRecords.date, from), lte(treatmentRecords.date, to)))
        .orderBy(desc(treatmentRecords.date), desc(treatmentRecords.id));
    case "progress-summary": {
      const [allPatients, recs] = await Promise.all([
        db.select().from(patients),
        db
          .select()
          .from(treatmentRecords)
          .where(and(gte(treatmentRecords.date, from), lte(treatmentRecords.date, to)))
          .orderBy(treatmentRecords.date, treatmentRecords.id),
      ]);
      const pMap = new Map(allPatients.map((p) => [p.id, p]));
      const byPatient = new Map<number, typeof recs>();
      for (const r of recs) {
        const arr = byPatient.get(r.patientId) ?? [];
        arr.push(r);
        byPatient.set(r.patientId, arr);
      }
      return Array.from(byPatient.entries())
        .map(([pid, list]) => {
          const s = summarizeAllDatesForPatient(pMap.get(pid), list, pid);
          return {
            patientCode: s.patientCode,
            patient: s.patientName,
            visits: s.totalVisits,
            proceduresCount: s.totalProcedures,
            firstVisit: s.firstVisit ?? "-",
            latestVisit: s.lastVisit ?? "-",
            teethTreated: s.teeth.join(", ") || "-",
            diagnoses: s.diagnoses.join("; ") || "-",
            proceduresSummary: s.treatments.join("; ") || "-",
            nextFollowUp: s.nextFollowUp ?? "-",
            totalCost: s.totalCost,
          };
        })
        .sort((a, b) => String(b.latestVisit).localeCompare(String(a.latestVisit)));
    }
    case "expenses":
      return db
        .select({ date: expenses.date, category: expenses.category, description: expenses.description, paidTo: expenses.paidTo, method: expenses.method, amount: expenses.amount })
        .from(expenses)
        .where(and(gte(expenses.date, from), lte(expenses.date, to)))
        .orderBy(desc(expenses.date));
    case "pnl": {
      const rev = await db.select({ d: payments.date, v: sql<number>`sum(amount)::float` }).from(payments).where(and(gte(payments.date, from), lte(payments.date, to))).groupBy(payments.date);
      const exp = await db.select({ d: expenses.date, v: sql<number>`sum(amount)::float` }).from(expenses).where(and(gte(expenses.date, from), lte(expenses.date, to))).groupBy(expenses.date);
      const days = Array.from(new Set([...rev.map((r) => r.d), ...exp.map((r) => r.d)])).sort().reverse();
      return days.map((d) => {
        const r = rev.find((x) => x.d === d)?.v ?? 0;
        const e = exp.find((x) => x.d === d)?.v ?? 0;
        return { date: d, revenue: r, expenses: e, profit: r - e };
      });
    }
    case "inventory":
      return db
        .select({ name: inventory.name, category: inventory.category, sku: inventory.sku, quantity: inventory.quantity, unit: inventory.unit, reorderLevel: inventory.reorderLevel, status: sql<string>`case when quantity <= reorder_level then 'REORDER' else 'OK' end`, unitCost: inventory.unitCost, stockValue: sql<number>`(quantity * coalesce(unit_cost,0))::float`, supplier: inventory.supplier, expiryDate: inventory.expiryDate })
        .from(inventory)
        .orderBy(inventory.name);
    case "notifications":
      return db
        .select({ sentAt: sql<string>`to_char(${notifications.createdAt},'YYYY-MM-DD HH24:MI')`, channel: notifications.channel, type: notifications.type, recipient: notifications.recipient, subject: notifications.subject, status: notifications.status, sentBy: notifications.sentBy })
        .from(notifications)
        .where(and(gte(notifications.createdAt, new Date(from)), lte(notifications.createdAt, new Date(to + "T23:59:59"))))
        .orderBy(desc(notifications.createdAt));
    case "consents":
      return db
        .select({ created: sql<string>`to_char(${patientConsents.createdAt},'YYYY-MM-DD')`, patient: pname, title: patientConsents.title, status: patientConsents.status, signedBy: patientConsents.signedBy, signedAt: sql<string>`to_char(${patientConsents.signedAt},'YYYY-MM-DD HH24:MI')` })
        .from(patientConsents)
        .where(and(gte(patientConsents.createdAt, new Date(from)), lte(patientConsents.createdAt, new Date(to + "T23:59:59"))))
        .orderBy(desc(patientConsents.createdAt));
    default: {
      const [revRows, expRows, invRows, outRows, apptRows, doneRows, cancelRows, patientRows, treatmentRows, onlineRows] = await Promise.all([
        db.select({ value: sql<number>`coalesce(sum(amount),0)::float` }).from(payments).where(and(gte(payments.date, from), lte(payments.date, to))),
        db.select({ value: sql<number>`coalesce(sum(amount),0)::float` }).from(expenses).where(and(gte(expenses.date, from), lte(expenses.date, to))),
        db.select({ billed: sql<number>`coalesce(sum(total),0)::float`, count: sql<number>`count(*)::int` }).from(invoices).where(and(gte(invoices.date, from), lte(invoices.date, to))),
        db.select({ value: sql<number>`coalesce(sum(total-paid),0)::float` }).from(invoices).where(and(gte(invoices.date, from), lte(invoices.date, to), sql`${invoices.status} <> 'paid'`)),
        db.select({ count: sql<number>`count(*)::int` }).from(appointments).where(and(gte(appointments.date, from), lte(appointments.date, to))),
        db.select({ count: sql<number>`count(*)::int` }).from(appointments).where(and(gte(appointments.date, from), lte(appointments.date, to), eq(appointments.status, "completed"))),
        db.select({ count: sql<number>`count(*)::int` }).from(appointments).where(and(gte(appointments.date, from), lte(appointments.date, to), eq(appointments.status, "cancelled"))),
        db.select({ count: sql<number>`count(*)::int` }).from(patients).where(and(gte(patients.createdAt, new Date(from)), lte(patients.createdAt, new Date(to + "T23:59:59")))),
        db.select({ count: sql<number>`count(*)::int` }).from(treatmentRecords).where(and(gte(treatmentRecords.date, from), lte(treatmentRecords.date, to))),
        db.select({ count: sql<number>`count(*)::int` }).from(appointments).where(and(gte(appointments.date, from), lte(appointments.date, to), eq(appointments.source, "online"))),
      ]);
      const numeric = (value: unknown) => {
        const n = Number(value ?? 0);
        return Number.isFinite(n) ? n : 0;
      };
      const revenue = numeric(revRows[0]?.value);
      const expensesTotal = numeric(expRows[0]?.value);
      const billed = numeric(invRows[0]?.billed);
      const invoiceCount = numeric(invRows[0]?.count);
      const outstanding = numeric(outRows[0]?.value);
      const appointmentCount = numeric(apptRows[0]?.count);
      const completedCount = numeric(doneRows[0]?.count);
      const cancelledCount = numeric(cancelRows[0]?.count);
      const newPatients = numeric(patientRows[0]?.count);
      const procedures = numeric(treatmentRows[0]?.count);
      const onlineBookings = numeric(onlineRows[0]?.count);
      const rows = [
        { metric: "Period", value: `${from} to ${to}` },
        { metric: "Total Collections (₹)", value: revenue },
        { metric: "Total Billed (₹)", value: billed },
        { metric: "Invoices Raised", value: invoiceCount },
        { metric: "Outstanding Dues (₹)", value: outstanding },
        { metric: "Total Expenses (₹)", value: expensesTotal },
        { metric: "Net Profit (₹)", value: revenue - expensesTotal },
        { metric: "Appointments", value: appointmentCount },
        { metric: "Completed Appointments", value: completedCount },
        { metric: "Cancelled Appointments", value: cancelledCount },
        { metric: "Completion Rate (%)", value: appointmentCount ? Math.round((completedCount / appointmentCount) * 100) : 0 },
        { metric: "Online Bookings", value: onlineBookings },
        { metric: "New Patients", value: newPatients },
        { metric: "Procedures Performed", value: procedures },
        { metric: "Avg Revenue / Procedure (₹)", value: procedures ? Math.round(revenue / procedures) : 0 },
      ];
      // Revenue and expense figures are only shown to the Super Admin and Admins.
      const financeMetrics = new Set(["Total Collections (₹)", "Total Expenses (₹)", "Net Profit (₹)", "Avg Revenue / Procedure (₹)"]);
      return fin ? rows : rows.filter((r) => !financeMetrics.has(r.metric));
    }
  }
}
