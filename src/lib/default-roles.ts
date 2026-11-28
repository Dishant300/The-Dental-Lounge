import { MODULES, ACTIONS } from "@/lib/permissions";

export type Perms = Record<string, string[]>;

const FULL = [...ACTIONS] as string[];

/** Built-in clinic roles and their default access rights. */
export const DEFAULT_ROLES: { name: string; description: string; permissions: Perms }[] = [
  {
    name: "Administrator",
    description: "Full access to all modules",
    permissions: Object.fromEntries(MODULES.map((m) => [m, [...FULL]])),
  },
  {
    name: "Dentist",
    description: "Clinical access: patients, EMR, appointments, consents",
    permissions: {
      dashboard: ["view"],
      patients: ["view", "create", "edit", "export"],
      appointments: ["view", "create", "edit"],
      treatments: ["view"],
      emr: ["view", "create", "edit", "delete", "export"],
      consents: ["view", "create", "edit", "export"],
      invoices: ["view"],
      analytics: ["view"],
      reports: ["view", "export"],
      medications: ["view", "create", "edit"],
      quotes: ["view", "create", "edit"],
      education: [...FULL],
    },
  },
  {
    name: "Receptionist",
    description: "Front-desk: appointments, patients, notifications, billing",
    permissions: {
      dashboard: ["view"],
      patients: ["view", "create", "edit"],
      appointments: ["view", "create", "edit", "delete"],
      invoices: ["view", "create", "edit"],
      notifications: ["view", "create"],
      consents: ["view", "create"],
      treatments: ["view"],
      quotes: ["view", "create", "edit"],
      attendance: ["view", "create", "edit"],
      education: ["view"],
    },
  },
  {
    name: "Accountant",
    description: "Finance: invoices, payments, expenses, reports",
    permissions: {
      dashboard: ["view"],
      invoices: ["view", "create", "edit", "export"],
      expenses: ["view", "create", "edit", "delete", "export"],
      inventory: ["view", "export"],
      reports: ["view", "export"],
      analytics: ["view"],
      quotes: ["view", "export"],
      attendance: ["view", "export"],
      payroll: ["view", "create", "edit", "export"],
    },
  },
];

/** Default permissions for a role name; custom roles default to dashboard view only. */
export function defaultPermissionsFor(name: unknown): Perms {
  const n = String(name ?? "").trim().toLowerCase();
  const role = DEFAULT_ROLES.find((r) => r.name.toLowerCase() === n);
  return role ? structuredClone(role.permissions) : { dashboard: ["view"] };
}

/** Normalises stored permissions (which may be corrupted) into a clean object. */
export function normalizePerms(v: unknown): Perms {
  let p = v;
  if (typeof p === "string") {
    try { p = JSON.parse(p); } catch { return {}; }
  }
  if (!p || typeof p !== "object" || Array.isArray(p)) return {};
  return Object.fromEntries(
    Object.entries(p as Record<string, unknown>).filter(([, a]) => Array.isArray(a)).map(([m, a]) => [m, (a as unknown[]).map(String)]),
  );
}
