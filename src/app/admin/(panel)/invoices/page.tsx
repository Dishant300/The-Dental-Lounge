"use client";

import { Printer } from "lucide-react";
import { ResourcePage, type Row } from "@/components/admin/ResourcePage";
import { SendNotification } from "@/components/admin/SendNotification";
import { useAdmin } from "@/components/admin/context";
import { esc, itemsTable, printDoc, totalsTable } from "@/components/admin/printDoc";
import { formatINR, todayStr } from "@/lib/utils";

export default function InvoicesPage() {
  const { clinic, toast } = useAdmin();
  const print = (r: Row, lookups: Record<string, Map<number, string>>) => {
    const ok = printDoc(
      String(r.invoiceNo),
      `<h2>INVOICE ${esc(r.invoiceNo)}</h2><p><b>Patient:</b> ${esc(lookups.patients?.get(Number(r.patientId)) ?? r.patientId)}<br/><b>Date:</b> ${esc(r.date)}<br/><b>Status:</b> ${esc(String(r.status).toUpperCase())}</p>` +
        itemsTable((r.items as never[]) ?? []) +
        totalsTable([
          ["Subtotal", formatINR(r.subtotal as number)],
          ["Discount", `- ${formatINR(r.discount as number)}`],
          ["Tax", formatINR(r.tax as number)],
          ["Total", formatINR(r.total as number), true],
          ["Paid", formatINR(r.paid as number)],
          ["Balance Due", formatINR(Number(r.total) - Number(r.paid)), true],
        ]) +
        (r.notes ? `<p class="ft">${esc(r.notes)}</p>` : ""),
      clinic,
    );
    if (!ok) toast("Your browser blocked the print window — allow pop-ups for this site", "err");
  };

  return (
    <ResourcePage
      resource="invoices"
      module="invoices"
      title="Invoices"
      subtitle="Enter what the patient has paid in the Paid field — each change is logged as a receipt for the collection reports."
      dateFilter
      filters={[{ key: "status", label: "Status", options: ["unpaid", "partial", "paid"] }]}
      lookups={{
        patients: { resource: "patients", label: (r) => `${r.firstName} ${r.lastName ?? ""}`.trim(), sub: (r) => String(r.phone ?? "") },
        treatments: { resource: "treatments", label: (r) => String(r.name) },
      }}
      fields={[
        { key: "invoiceNo", label: "Invoice #", placeholder: "Auto-generated", render: (r) => <span className="font-mono text-xs font-bold">{String(r.invoiceNo)}</span> },
        { key: "date", label: "Date", type: "date", required: true, default: () => todayStr() },
        { key: "patientId", label: "Patient", type: "select", lookup: "patients", required: true },
        { key: "items", label: "Line Items", type: "items", catalog: "treatments", default: [] },
        { key: "discount", label: "Discount (₹)", type: "money", default: 0 },
        { key: "tax", label: "Tax / GST (₹)", type: "money", default: 0 },
        { key: "total", label: "Total", type: "money", hideInForm: true },
        { key: "paid", label: "Paid so far (₹)", type: "money", default: 0 },
        { key: "paymentMethod", label: "Payment method (for this change)", type: "select", options: ["cash", "upi", "card", "bank", "insurance"], default: "cash", hideInTable: true },
        { key: "status", label: "Status", badge: true, hideInForm: true },
        { key: "dueDate", label: "Due Date", type: "date", hideInTable: true },
        { key: "notes", label: "Notes", type: "textarea", hideInTable: true },
      ]}
      rowActions={(r, { lookups }) => (
        <>
          <button title="Print / PDF" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => print(r, lookups)}><Printer size={16} /></button>
          <SendNotification type="invoice" id={r.id} patientId={r.patientId as number} compact />
        </>
      )}
    />
  );
}
