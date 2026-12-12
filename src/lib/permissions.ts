export const MODULES = [
  "dashboard",
  "patients",
  "appointments",
  "treatments",
  "emr",
  "invoices",
  "quotes",
  "medications",
  "consents",
  "inventory",
  "expenses",
  "attendance",
  "payroll",
  "notifications",
  "reports",
  "analytics",
  "users",
  "roles",
  "settings",
  "education",
] as const;
export type Module = (typeof MODULES)[number];
export const ACTIONS = ["view", "create", "edit", "delete", "export"] as const;
export type Action = (typeof ACTIONS)[number];

/** The one account allowed to use "Delete All" on any list. */
export const SUPER_ADMIN_EMAIL = "dishant@itbeyondhorizons.in";

/** Modules that hold revenue/expense figures: only the Super Admin and Admins may use them. */
export const FINANCE_MODULES: readonly string[] = ["expenses"];

/** True for the built-in "Administrator" role (or a custom role simply named "Admin"). */
export function isAdminRoleName(name: unknown) {
  return /^(admin|administrator)$/i.test(String(name ?? "").trim());
}
