import { and, desc, eq, gte, inArray, isNotNull, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { appointments, expenses, inventory, invoices, notifications, patients, payments } from "@/db/schema";
import { birthdayWindow } from "@/lib/birthday";
import { handleError, requirePermission } from "@/lib/auth";
import { addDays, todayStr } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requirePermission("dashboard", "view");
    const fin = user.canViewFinance;
    const today = todayStr();
    const monthStart = today.slice(0, 8) + "01";
    const prevMonthStart = todayStr(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1));
    const prevMonthEnd = todayStr(new Date(new Date().getFullYear(), new Date().getMonth(), 0));
    const d30 = todayStr(addDays(new Date(), -29));
    const bWindow = birthdayWindow();

    const [todayAppts, unread, patientsTotal, newPatientsMonth, revMonth, revPrev, outstanding, expMonth, lowStock, upcoming, recentOnline, trend, statusMix, birthdayRows] =
      await Promise.all([
        db.select().from(appointments).where(eq(appointments.date, today)).orderBy(appointments.time),
        db.select({ c: sql<number>`count(*)::int` }).from(appointments).where(eq(appointments.isRead, false)),
        db.select({ c: sql<number>`count(*)::int` }).from(patients),
        db.select({ c: sql<number>`count(*)::int` }).from(patients).where(gte(patients.createdAt, new Date(monthStart))),
        db.select({ s: sql<number>`coalesce(sum(amount),0)::float` }).from(payments).where(gte(payments.date, monthStart)),
        db.select({ s: sql<number>`coalesce(sum(amount),0)::float` }).from(payments).where(and(gte(payments.date, prevMonthStart), lte(payments.date, prevMonthEnd))),
        db.select({ s: sql<number>`coalesce(sum(total - paid),0)::float` }).from(invoices).where(sql`${invoices.status} <> 'paid'`),
        db.select({ s: sql<number>`coalesce(sum(amount),0)::float` }).from(expenses).where(gte(expenses.date, monthStart)),
        db.select().from(inventory).where(sql`${inventory.quantity} <= ${inventory.reorderLevel}`),
        db.select().from(appointments).where(and(gte(appointments.date, today), sql`${appointments.status} in ('pending','confirmed')`)).orderBy(appointments.date, appointments.time).limit(8),
        db.select().from(appointments).where(eq(appointments.source, "online")).orderBy(desc(appointments.createdAt)).limit(6),
        db
          .select({ date: payments.date, amount: sql<number>`sum(amount)::float` })
          .from(payments)
          .where(gte(payments.date, d30))
          .groupBy(payments.date)
          .orderBy(payments.date),
        db.select({ status: appointments.status, c: sql<number>`count(*)::int` }).from(appointments).where(gte(appointments.date, d30)).groupBy(appointments.status),
        db
          .select({ id: patients.id, firstName: patients.firstName, lastName: patients.lastName, phone: patients.phone, dob: patients.dob, patientCode: patients.patientCode })
          .from(patients)
          .where(and(isNotNull(patients.dob), inArray(sql<string>`to_char(${patients.dob}, 'MM-DD')`, bWindow.map((w) => w.md)))),
      ]);

    // Upcoming birthdays (today + next 4 days), soonest first, with whether a wish was already sent recently.
    const ids = birthdayRows.map((p) => p.id);
    const sentRows = ids.length
      ? await db
          .select({ patientId: notifications.patientId })
          .from(notifications)
          .where(and(eq(notifications.type, "birthday"), inArray(notifications.patientId, ids), gte(notifications.createdAt, addDays(new Date(), -10))))
      : [];
    const sent = new Set(sentRows.map((r) => r.patientId));
    const birthdays = birthdayRows
      .map((p) => {
        const md = String(p.dob).slice(5, 10);
        const w = bWindow.find((x) => x.md === md)!;
        const born = Number(String(p.dob).slice(0, 4));
        const turning = born ? Number(w.date.slice(0, 4)) - born : null;
        return { ...p, date: w.date, daysAway: w.daysAway, turning: turning && turning > 0 && turning < 130 ? turning : null, wished: sent.has(p.id) };
      })
      .sort((a, b) => a.daysAway - b.daysAway || a.firstName.localeCompare(b.firstName));

    return Response.json({
      today: todayAppts,
      kpis: {
        todayCount: todayAppts.length,
        unreadBookings: unread[0].c,
        patients: patientsTotal[0].c,
        newPatientsMonth: newPatientsMonth[0].c,
        // Revenue and expense figures are only sent to the Super Admin and Admins.
        revenueMonth: fin ? revMonth[0].s : null,
        revenuePrevMonth: fin ? revPrev[0].s : null,
        outstanding: outstanding[0].s,
        expensesMonth: fin ? expMonth[0].s : null,
        lowStock: lowStock.length,
      },
      lowStock,
      upcoming,
      recentOnline,
      trend: fin ? trend : [],
      canViewFinance: fin,
      statusMix,
      birthdays,
    });
  } catch (e) {
    return handleError(e);
  }
}
