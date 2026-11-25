"use client";

import { ResourcePage } from "@/components/admin/ResourcePage";
import { MODULES, ACTIONS } from "@/lib/permissions";

type Perms = Record<string, string[]>;

function PermissionMatrix({ value, onChange }: { value: Perms; onChange: (p: Perms) => void }) {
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
  return (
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
  );
}

export default function RolesPage() {
  return (
    <ResourcePage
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
            const p = (r.permissions ?? {}) as Perms;
            const mods = Object.entries(p).filter(([, a]) => a.length).map(([m]) => m);
            return <span className="text-xs text-slate-500">{mods.length === MODULES.length ? "All modules" : mods.length ? mods.join(", ") : "No access"}</span>;
          },
          renderInput: (v, set) => <PermissionMatrix value={(v ?? {}) as Perms} onChange={set} />,
        },
      ]}
    />
  );
}
