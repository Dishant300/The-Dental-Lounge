"use client";

import { ResourcePage } from "@/components/admin/ResourcePage";

export default function UsersPage() {
  return (
    <ResourcePage
      resource="users"
      module="users"
      title="Users & Staff Logins"
      subtitle="Create staff accounts and assign one or more roles — a user with several roles gets the combined permissions of all of them. Default password for bulk-uploaded users is Welcome@123."
      lookups={{ roles: { resource: "roles", label: (r) => String(r.name) } }}
      fields={[
        { key: "name", label: "Full Name", required: true },
        { key: "email", label: "Email (login)", type: "email", required: true },
        { key: "phone", label: "Phone", type: "tel" },
        {
          key: "roleIds",
          label: "Roles (select one or more)",
          type: "multiselect",
          lookup: "roles",
          render: (r, l) => {
            if (r.isSuperAdmin) return <span className="badge grad text-white">Super Admin</span>;
            const ids = Array.isArray(r.roleIds) && r.roleIds.length ? r.roleIds : r.roleId ? [r.roleId] : [];
            if (!ids.length) return "-";
            return (
              <span className="flex flex-wrap gap-1">
                {ids.map((id) => <span key={String(id)} className="badge bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">{l.roles?.get(Number(id)) ?? `#${id}`}</span>)}
              </span>
            );
          },
        },
        { key: "password", label: "Password (leave blank to keep)", type: "password", hideInTable: true },
        { key: "isActive", label: "Active", type: "boolean", default: true },
      ]}
    />
  );
}
