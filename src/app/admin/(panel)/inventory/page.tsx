"use client";

import { ResourcePage } from "@/components/admin/ResourcePage";

export default function InventoryPage() {
  return (
    <ResourcePage
      resource="inventory"
      module="inventory"
      title="Inventory & Consumables"
      subtitle="Track stock levels, suppliers and expiry. Items at or below reorder level are flagged."
      filters={[{ key: "category", label: "Category", options: ["Consumables", "Restorative", "Endodontics", "Anaesthetics", "Prosthodontics", "Preventive", "Instruments", "Medicines"] }]}
      fields={[
        { key: "name", label: "Item", required: true, render: (r) => <span className="font-semibold">{String(r.name)}{Number(r.quantity) <= Number(r.reorderLevel ?? 0) && <span className="ml-2 rounded-full bg-rose-100 px-2 text-[10px] font-black text-rose-600">LOW</span>}</span> },
        { key: "category", label: "Category", type: "select", options: ["Consumables", "Restorative", "Endodontics", "Anaesthetics", "Prosthodontics", "Preventive", "Instruments", "Medicines"] },
        { key: "sku", label: "SKU" },
        { key: "quantity", label: "Qty", type: "number", required: true, default: 0 },
        { key: "unit", label: "Unit", default: "pcs" },
        { key: "reorderLevel", label: "Reorder Level", type: "number", default: 5 },
        { key: "unitCost", label: "Unit Cost", type: "money" },
        { key: "supplier", label: "Supplier" },
        { key: "expiryDate", label: "Expiry", type: "date" },
      ]}
    />
  );
}
