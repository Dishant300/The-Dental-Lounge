import type { ClinicInfo } from "@/lib/notify";
import { formatINR } from "@/lib/utils";

/** Escape text before it is placed into a printable HTML document. */
export const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

type Item = { description: string; qty: number; rate: number; amount: number };
export const itemsTable = (items: Item[]) =>
  `<table><thead><tr><th>#</th><th>Description</th><th>Qty</th><th>Rate</th><th class="r">Amount</th></tr></thead><tbody>${items
    .map((i, n) => `<tr><td>${n + 1}</td><td>${esc(i.description)}</td><td>${esc(i.qty)}</td><td>${esc(formatINR(i.rate))}</td><td class="r">${esc(formatINR(i.amount))}</td></tr>`)
    .join("")}</tbody></table>`;
export const totalsTable = (rows: [string, string, boolean?][]) =>
  `<table style="width:340px;margin-left:auto">${rows.map(([l, v, b]) => (b ? `<tr><th>${esc(l)}</th><th class="r">${esc(v)}</th></tr>` : `<tr><td>${esc(l)}</td><td class="r">${esc(v)}</td></tr>`)).join("")}</table>`;

/** Opens a print-ready page with the clinic letterhead. `bodyHtml` must already be escaped. */
export function printDoc(title: string, bodyHtml: string, clinic: ClinicInfo) {
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
body{font-family:Inter,Arial,sans-serif;padding:32px;color:#0f172a}h1{margin:0;font-size:22px}h2{margin:24px 0 8px}
table{width:100%;border-collapse:collapse;margin-top:16px}th,td{padding:8px;border-bottom:1px solid #e2e8f0;text-align:left}th{background:#f1f5f9}.r{text-align:right}
.hd{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #0fb5b1;padding-bottom:16px}.hd p{margin:4px 0 0;font-size:13px;color:#475569}
.ft{margin-top:40px;font-size:12px;color:#64748b}</style></head><body>
<div class="hd"><img src="${location.origin}/api/logo" height="70" alt=""/><div style="text-align:right"><h1>${esc(clinic.name)}</h1><p>${esc(clinic.doctor)}${clinic.doctorDegree ? ` · ${esc(clinic.doctorDegree)}` : ""}${clinic.doctorTitle ? `<br/>${esc(clinic.doctorTitle)}` : ""}<br/>${esc(clinic.address)}<br/>${esc(clinic.phone)} · ${esc(clinic.email)}${clinic.gstin ? "<br/>GSTIN: " + esc(clinic.gstin) : ""}</p></div></div>
${bodyHtml}<p class="ft">${esc(clinic.tagline)}</p><script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`);
  w.document.close();
  return true;
}
