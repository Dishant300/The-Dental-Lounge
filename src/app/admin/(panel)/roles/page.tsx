"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { ResourcePage } from "@/components/admin/ResourcePage";
import { api, useAdmin } from "@/components/admin/context";
import { MODULES, ACTIONS } from "@/lib/permissions";
import { DEFAULT_ROLES, defaultPermissionsFor, normalizePerms, type Perms } from "@/lib/default-roles";

function PermissionMatrix({ value, onChange, roleName }: { value: Perms; onChange: (p: Perms) => void; roleName: unknown }) {
  const builtIn = DEFAULT_ROLES.some((r) => r.name.toLowerCase() === String(roleName ?? "").trim().toLowerCase());
  const toggle = (m: string, a: string) => {
    const cur = new Set(value[m] ?? []);
    if (cur.has(a)) cur.delete(a); else { cur.add(a); if (a !== "view") cur.add("view"); }
    onChange({ ...value, [m]: [...cur] });
  };
  const toggleRow = (m: string) => {
    const full = (value[m] ?? []).length === ACTIONS.length;
    onChange({ ...value, [m]: full ? [] : [...ACTIONS] });
  };
  const toggleAll = () => {
    const full = MODULES.every((m) => (value[m] ?? []).length === ACTIONS.length);
    onChange(Object.fromEntries(MODULES.map((m) => [m, full ? [] : [...ACTIONS]])));
  };
  const reset = () => {
    if (confirm(builtIn ? `Reset permissions to the default for "${String(roleName)}"?` : "This is a custom role. Reset permissions to the default (Dashboard view only)?")) {
      onChange(defaultPermissionsFor(roleName));
    }
  };
  return (
    <div className="space-y-2">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-xs text-slate-500">{builtIn ? "Built-in role — defaults are available." : "Custom role — default is Dashboard view only."}</span>
      <button type="button" className="btn-ghost text-xs" onClick={reset}><RotateCcw size={14} /> Reset to Default</button>
    </div>
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th><button type="button" className="text-[var(--p2)] dark:text-[var(--p1)]" onClick={toggleAll}>Module (toggle all)</button></th>
            {ACTIONS.map((a) => <th key={a} className="text-center capitalize">{a}</th>)}
          </tr>
        </thead>
        <tbody>
          {MODULES.map((m) => (
            <tr key={m}>
              <td><button type="button" className="font-semibold capitalize" onClick={() => toggleRow(m)}>{m}</button></td>
              {ACTIONS.map((a) => (
                <td key={a} className="text-center">
                  <input type="checkbox" className="h-4 w-4 accent-[var(--p2)]" checked={(value[m] ?? []).includes(a)} onChange={() => toggle(m, a)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </div>
  );
}

export default function RolesPage() {
  const { can, toast } = useAdmin();
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);

  async function resetDefaults() {
    if (!confirm("Restore the built-in roles (Administrator, Dentist, Receptionist, Accountant) to their default permissions? Custom roles are not changed.")) return;
    setBusy(true);
    try {
      const { data } = await api<{ data: { id: number; name: string }[] }>("/api/roles?limit=2000");
      for (const def of DEFAULT_ROLES) {
        const existing = data.find((r) => r.name.trim().toLowerCase() === def.name.toLowerCase());
        const body = { name: def.name, description: def.description, permissions: def.permissions };
        if (existing) await api(`/api/roles/${existing.id}`, { method: "PUT", json: body });
        else await api("/api/roles", { method: "POST", json: body });
      }
      toast("Default roles restored");
      setVersion((v) => v + 1);
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ResourcePage
      key={version}
      headerActions={can("roles", "edit") && can("roles", "create") ? (
        <button className="btn-ghost" disabled={busy} onClick={resetDefaults}><RotateCcw size={16} /> {busy ? "Resetting…" : "Reset Default Roles"}</button>
      ) : undefined}
      resource="roles"
      module="roles"
      title="Roles & Access Rights"
      subtitle="Define what each role can view, create, edit, delete and export. Super Admin always has full access."
      fields={[
        { key: "name", label: "Role Name", required: true },
        { key: "description", label: "Description" },
        {
          key: "permissions",
          label: "Permissions",
          type: "custom",
          span: 2,
          default: {},
          render: (r) => {
            const p = normalizePerms(r.permissions);
            const mods = Object.entries(p).filter(([, a]) => a.length).map(([m]) => m);
            return <span className="text-xs text-slate-500">{mods.length === MODULES.length ? "All modules" : mods.length ? mods.join(", ") : "No access"}</span>;
          },
          renderInput: (v, set, form) => <PermissionMatrix value={normalizePerms(v)} onChange={set} roleName={form.name} />,
        },
      ]}
    />
  );
}
