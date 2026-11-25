"use client";

import { ResourcePage } from "@/components/admin/ResourcePage";

export default function UsersPage() {
  return (
    <ResourcePage
      resource="users"
      module="users"
      title="Users & Staff Logins"
      subtitle="Create staff accounts and assign a role. Default password for bulk-uploaded users is Welcome@123."
      lookups={{ roles: { resource: "roles", label: (r) => String(r.name) } }}
      fields={[
        { key: "name", label: "Full Name", required: true },
        { key: "email", label: "Email (login)", type: "email", required: true },
        { key: "phone", label: "Phone", type: "tel" },
        { key: "roleId", label: "Role", type: "select", lookup: "roles", render: (r, l) => (r.isSuperAdmin ? <span className="badge grad text-white">Super Admin</span> : l.roles?.get(Number(r.roleId)) ?? "-") },
        { key: "password", label: "Password (leave blank to keep)", type: "password", hideInTable: true },
        { key: "isActive", label: "Active", type: "boolean", default: true },
      ]}
    />
  );
}
