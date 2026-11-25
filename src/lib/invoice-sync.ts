import { eq } from "drizzle-orm";
import { db } from "@/db";
import { payments } from "@/db/schema";
import { todayStr } from "@/lib/utils";

type Inv = Record<string, unknown>;

/** Collections are derived from the invoice's "Paid" amount: every change is logged as a receipt. */
export async function syncInvoicePayment(before: Inv | null, after: Inv, method?: unknown) {
  const delta = Number(after.paid ?? 0) - Number(before?.paid ?? 0);
  if (!delta) return;
  await db.insert(payments).values({
    invoiceId: Number(after.id),
    patientId: Number(after.patientId),
    amount: delta,
    method: typeof method === "string" && method ? method : "cash",
    date: todayStr(),
    reference: delta > 0 ? "Recorded from invoice" : "Correction from invoice",
  });
}

export async function removeInvoicePayments(invoiceId: number) {
  await db.delete(payments).where(eq(payments.invoiceId, invoiceId));
}
