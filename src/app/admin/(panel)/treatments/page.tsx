"use client";

import { ResourcePage } from "@/components/admin/ResourcePage";

const CATS = ["General", "Preventive", "Restorative", "Endodontics", "Oral Surgery", "Prosthodontics", "Implantology", "Cosmetic", "Orthodontics", "Pediatric", "Periodontics"];

export default function TreatmentsPage() {
  return (
    <ResourcePage
      resource="treatments"
      module="treatments"
      title="Treatment Catalog"
      subtitle="Services offered with pricing. Active treatments appear on the website booking form."
      filters={[{ key: "category", label: "Category", options: CATS }, { key: "isActive", label: "Status", options: [{ value: "true", label: "Active" }, { value: "false", label: "Inactive" }] }]}
      fields={[
        { key: "name", label: "Treatment Name", required: true },
        { key: "category", label: "Category", type: "select", options: CATS },
        { key: "price", label: "Price", type: "money", required: true },
        { key: "durationMinutes", label: "Duration (min)", type: "number", default: 30 },
        { key: "description", label: "Description", type: "textarea" },
        { key: "isActive", label: "Active (show on website)", type: "boolean", default: true },
      ]}
    />
  );
}
