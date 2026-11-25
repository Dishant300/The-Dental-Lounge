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
