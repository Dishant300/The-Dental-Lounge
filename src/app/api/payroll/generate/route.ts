import { and, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { attendance, payroll, staff } from "@/db/schema";
import { handleError, requirePermission } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Body: { month: "YYYY-MM" }. Working days = all days except Sundays.
 * Pay is reduced only for days marked absent (1 day) or half-day (0.5 day); unmarked days are paid.
 */
export async function POST(req: Request) {
  try {
    await requirePermission("payroll", "create");
    const { month } = await req.json();
    if (!/^\d{4}-\d{2}$/.test(String(month))) return Response.json({ error: "Month must be YYYY-MM" }, { status: 400 });
    const [y, mo] = String(month).split("-").map(Number);
    const days = new Date(y, mo, 0).getDate();
    let working = 0;
    for (let d = 1; d <= days; d++) if (new Date(y, mo - 1, d).getDay() !== 0) working++;
    const from = `${month}-01`;
    const to = `${month}-${String(days).padStart(2, "0")}`;
    const people = await db.select().from(staff).where(eq(staff.isActive, true));
    const marks = await db.select().from(attendance).where(and(gte(attendance.date, from), lte(attendance.date, to)));
    const existing = await db.select().from(payroll).where(eq(payroll.month, String(month)));
    let created = 0, updated = 0, skipped = 0;
    for (const s of people) {
      const mine = marks.filter((a) => a.staffId === s.id);
      const absent = mine.filter((a) => a.status === "absent").length;
      const half = mine.filter((a) => a.status === "half-day").length;
      const leave = mine.filter((a) => a.status === "leave").length;
      const payable = Math.max(0, working - absent - half * 0.5);
      const earned = working ? Math.round((s.monthlySalary / working) * payable) : 0;
      const prev = existing.find((p) => p.staffId === s.id);
      const base = { workingDays: working, payableDays: payable, absentDays: absent, halfDays: half, leaveDays: leave, monthlySalary: s.monthlySalary, earned };
      if (prev?.status === "paid") {
        skipped++;
      } else if (prev) {
        await db.update(payroll).set({ ...base, netPay: Math.round(earned + (prev.allowances ?? 0) - (prev.deductions ?? 0)) }).where(eq(payroll.id, prev.id));
        updated++;
      } else {
        await db.insert(payroll).values({ staffId: s.id, month: String(month), ...base, allowances: 0, deductions: 0, netPay: earned, status: "pending" });
        created++;
      }
    }
    return Response.json({ ok: true, month, workingDays: working, created, updated, skipped });
  } catch (e) {
    return handleError(e);
  }
}
