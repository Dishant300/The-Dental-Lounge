"use client";

import { FileOutput, Printer } from "lucide-react";
import { ResourcePage, type Row } from "@/components/admin/ResourcePage";
import { SendNotification } from "@/components/admin/SendNotification";
import { api, useAdmin } from "@/components/admin/context";
import { esc, itemsTable, printDoc, totalsTable } from "@/components/admin/printDoc";
import { addDays, formatINR, todayStr } from "@/lib/utils";

type Item = { description: string; qty: number; rate: number; amount: number };
const STATUSES = ["draft", "sent", "accepted", "declined", "converted"];
const DISCLAIMER = "This is an estimate. The final amount may change after clinical examination.";

export default function QuotesPage() {
  const { clinic, toast, can } = useAdmin();

  const message = (r: Row, name: string) => {
    const lines = ((r.items as Item[]) ?? []).map((i) => `  • ${i.description} × ${i.qty} = ${formatINR(i.amount)}`).join("\n");
    return `Dear ${name || "Patient"},\n\nHere is your treatment estimate from ${clinic.name}.\n\n📋 Estimate: ${r.quoteNo}\n📅 Date: ${r.date}\n\n${lines}\n\nSubtotal: ${formatINR(r.subtotal as number)}\nDiscount: ${formatINR(r.discount as number)}\nTax: ${formatINR(r.tax as number)}\nESTIMATED TOTAL: ${formatINR(r.total as number)}${r.validUntil ? `\nValid until: ${r.validUntil}` : ""}\n\n${DISCLAIMER}\n\n${clinic.doctor}${clinic.doctorDegree ? ` · ${clinic.doctorDegree}` : ""}${clinic.doctorTitle ? `\n${clinic.doctorTitle}` : ""}\n📞 ${clinic.phone}`;
  };

  const print = (r: Row, name: string) => {
    const ok = printDoc(
      String(r.quoteNo),
      `<h2>TREATMENT ESTIMATE ${esc(r.quoteNo)}</h2><p><b>Patient:</b> ${esc(name)}<br/><b>Date:</b> ${esc(r.date)}${r.validUntil ? `<br/><b>Valid until:</b> ${esc(r.validUntil)}` : ""}</p>` +
        itemsTable((r.items as Item[]) ?? []) +
        totalsTable([["Subtotal", formatINR(r.subtotal as number)], ["Discount", `- ${formatINR(r.discount as number)}`], ["Tax", formatINR(r.tax as number)], ["Estimated Total", formatINR(r.total as number), true]]) +
        `<p class="ft">${esc(r.notes ?? "")}<br/>${esc(DISCLAIMER)}</p>`,
      clinic,
    );
    if (!ok) toast("Your browser blocked the print window — allow pop-ups for this site", "err");
  };

  async function convert(r: Row, refresh: () => void) {
    if (!confirm(`Create an invoice from estimate ${r.quoteNo}?`)) return;
    try {
      const inv = await api<{ invoiceNo: string }>("/api/invoices", { method: "POST", json: { patientId: r.patientId, date: todayStr(), items: r.items, discount: r.discount, tax: r.tax, paid: 0, notes: `From estimate ${r.quoteNo}` } });
      await api(`/api/quotes/${r.id}`, { method: "PUT", json: { status: "converted" } });
      toast(`Invoice ${inv.invoiceNo} created`);
      refresh();
    } catch (e) {
      toast((e as Error).message, "err");
    }
  }

  return (
    <ResourcePage
      resource="quotes"
      module="quotes"
      title="Treatment Quotes & Estimator"
      subtitle="Pick treatments from the catalog to build an estimate, send it to the patient, then convert it to an invoice once accepted."
      createLabel="New Estimate"
      dateFilter
      filters={[{ key: "status", label: "Status", options: STATUSES }]}
      lookups={{
        patients: { resource: "patients", label: (r) => `${r.firstName} ${r.lastName ?? ""}`.trim(), sub: (r) => String(r.phone ?? "") },
        treatments: { resource: "treatments", label: (r) => String(r.name) },
      }}
      fields={[
        { key: "quoteNo", label: "Estimate #", placeholder: "Auto-generated", render: (r) => <span className="font-mono text-xs font-bold">{String(r.quoteNo)}</span> },
        { key: "date", label: "Date", type: "date", required: true, default: () => todayStr() },
        { key: "patientId", label: "Patient", type: "select", lookup: "patients", required: true },
        { key: "items", label: "Treatments in this estimate", type: "items", catalog: "treatments", default: [] },
        { key: "discount", label: "Discount (₹)", type: "money", default: 0 },
        { key: "tax", label: "Tax / GST (₹)", type: "money", default: 0 },
        { key: "total", label: "Estimated Total", type: "money", hideInForm: true },
        { key: "validUntil", label: "Valid Until", type: "date", default: () => todayStr(addDays(new Date(), 30)) },
        { key: "status", label: "Status", type: "select", options: STATUSES, default: "draft", badge: true },
        { key: "notes", label: "Notes", type: "textarea", hideInTable: true },
      ]}
      rowActions={(r, { refresh, lookups }) => {
        const name = lookups.patients?.get(Number(r.patientId)) ?? "";
        return (
          <>
            <button title="Print / PDF" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => print(r, name)}><Printer size={16} /></button>
            {r.status !== "converted" && can("invoices", "create") && (
              <button title="Convert to invoice" className="rounded-lg p-1.5 text-[var(--p2)] hover:bg-slate-100 dark:text-[var(--p1)] dark:hover:bg-slate-800" onClick={() => convert(r, refresh)}><FileOutput size={16} /></button>
            )}
            <SendNotification type="quote" id={r.id} patientId={r.patientId as number} presetMessage={message(r, name)} presetSubject={`Treatment estimate ${r.quoteNo} – ${clinic.name}`} compact />
          </>
        );
      }}
    />
  );
}
