"use client";

import { ResourcePage } from "@/components/admin/ResourcePage";
import { todayStr } from "@/lib/utils";

const CATS = ["Rent", "Salary", "Supplies", "Lab", "Utilities", "Equipment", "Marketing", "Maintenance", "Miscellaneous"];

export default function ExpensesPage() {
  return (
    <ResourcePage
      resource="expenses"
      module="expenses"
      title="Expenses"
      subtitle="Clinic running costs for profit & loss reporting."
      dateFilter
      defaultDays="30"
      filters={[{ key: "category", label: "Category", options: CATS }]}
      fields={[
        { key: "date", label: "Date", type: "date", required: true, default: () => todayStr() },
        { key: "category", label: "Category", type: "select", options: CATS, required: true },
        { key: "description", label: "Description" },
        { key: "amount", label: "Amount", type: "money", required: true },
        { key: "paidTo", label: "Paid To" },
        { key: "method", label: "Method", type: "select", options: ["cash", "upi", "card", "bank"], default: "cash", badge: true },
      ]}
    />
  );
}
