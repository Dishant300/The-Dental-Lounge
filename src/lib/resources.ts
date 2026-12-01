import type { PgTable } from "drizzle-orm/pg-core";
import {
  patients,
  appointments,
  treatments,
  treatmentRecords,
  invoices,
  payments,
  consentTemplates,
  patientConsents,
  inventory,
  expenses,
  notifications,
  users,
  roles,
  medications,
  treatmentMedications,
  drugInteractions,
  quotes,
  staff,
  attendance,
  payroll,
  educationVideos,
  campaigns,
  testimonials,
} from "@/db/schema";
import { hashPassword, HttpError } from "@/lib/auth";
import { ageFromDob, genCode } from "@/lib/utils";
import { extractYoutubeId } from "@/lib/youtube";

export type Row = Record<string, unknown>;

export type ResourceDef = {
  table: PgTable;
  module: string;
  search: string[];
  dateCol: string;
  hidden?: string[];
  beforeWrite?: (row: Row, mode: "create" | "update") => Row;
};

export const RESOURCES: Record<string, ResourceDef> = {
  patients: {
    table: patients,
    module: "patients",
    search: ["firstName", "lastName", "phone", "email", "patientCode", "city"],
    dateCol: "createdAt",
    beforeWrite: (row, mode) => {
      if (mode === "create" && !row.patientCode) row.patientCode = genCode("PT");
      const age = ageFromDob(row.dob);
      if (age !== null) row.age = age;
      return row;
    },
  },
  appointments: {
    table: appointments,
    module: "appointments",
    search: ["patientName", "phone", "email", "treatmentType"],
    dateCol: "date",
  },
  treatments: { table: treatments, module: "treatments", search: ["name", "category"], dateCol: "createdAt" },
  "treatment-records": {
    table: treatmentRecords,
    module: "emr",
    search: ["treatmentName", "diagnosis", "toothNumbers", "chiefComplaint"],
    dateCol: "date",
  },
  invoices: {
    table: invoices,
    module: "invoices",
    search: ["invoiceNo", "status", "notes"],
    dateCol: "date",
    beforeWrite: (row, mode) => {
      if (mode === "create" && !row.invoiceNo) row.invoiceNo = genCode("INV");
      const items = Array.isArray(row.items) ? (row.items as { qty: number; rate: number }[]) : null;
      if (items) {
        row.items = items.map((i) => ({ ...i, qty: Number(i.qty) || 0, rate: Number(i.rate) || 0, amount: (Number(i.qty) || 0) * (Number(i.rate) || 0) }));
        row.subtotal = (row.items as { amount: number }[]).reduce((s, i) => s + i.amount, 0);
      }
      if (row.subtotal !== undefined || row.discount !== undefined || row.tax !== undefined) {
        const subtotal = Number(row.subtotal ?? 0);
        const discount = Number(row.discount ?? 0);
        const tax = Number(row.tax ?? 0);
        row.total = Math.max(0, subtotal - discount + tax);
      }
      if (row.total !== undefined && row.paid !== undefined) {
        const total = Number(row.total);
        const paid = Number(row.paid);
        row.status = paid <= 0 ? "unpaid" : paid >= total ? "paid" : "partial";
      }
      return row;
    },
  },
  payments: { table: payments, module: "invoices", search: ["method", "reference", "notes"], dateCol: "date" },
  "consent-templates": {
    table: consentTemplates,
    module: "consents",
    search: ["title", "category"],
    dateCol: "createdAt",
  },
  "patient-consents": {
    table: patientConsents,
    module: "consents",
    search: ["title", "signedBy", "status"],
    dateCol: "createdAt",
  },
  inventory: { table: inventory, module: "inventory", search: ["name", "category", "sku", "supplier"], dateCol: "createdAt" },
  expenses: { table: expenses, module: "expenses", search: ["category", "description", "paidTo"], dateCol: "date" },
  notifications: {
    table: notifications,
    module: "notifications",
    search: ["recipient", "subject", "channel", "type", "status"],
    dateCol: "createdAt",
  },
  users: {
    table: users,
    module: "users",
    search: ["name", "email"],
    dateCol: "createdAt",
    hidden: ["passwordHash"],
    beforeWrite: (row, mode) => {
      const pw = row.password as string | undefined;
      delete row.password;
      if (pw) row.passwordHash = hashPassword(pw);
      else if (mode === "create") row.passwordHash = hashPassword("Welcome@123");
      delete row.isSuperAdmin;
      // Multi-role: keep roleIds as a clean id list and mirror the first one into roleId.
      if ("roleIds" in row) {
        let ids = row.roleIds;
        if (typeof ids === "string") {
          const str = ids; try { ids = JSON.parse(str); } catch { ids = str.split(/[,;|]/); }
        }
        const list = [...new Set((Array.isArray(ids) ? ids : ids == null || ids === "" ? [] : [ids]).map(Number).filter((n) => Number.isInteger(n) && n > 0))];
        row.roleIds = list;
        row.roleId = list[0] ?? null;
      } else if ("roleId" in row) {
        const id = Number(row.roleId);
        row.roleIds = Number.isInteger(id) && id > 0 ? [id] : [];
      }
      return row;
    },
  },
  roles: { table: roles, module: "roles", search: ["name", "description"], dateCol: "createdAt" },
  medications: { table: medications, module: "medications", search: ["name", "genericName", "drugClass"], dateCol: "createdAt" },
  "treatment-medications": { table: treatmentMedications, module: "medications", search: ["dosage", "instructions"], dateCol: "createdAt" },
  "drug-interactions": { table: drugInteractions, module: "medications", search: ["itemA", "itemB", "description", "type"], dateCol: "createdAt" },
  quotes: {
    table: quotes,
    module: "quotes",
    search: ["quoteNo", "status", "notes"],
    dateCol: "date",
    beforeWrite: (row, mode) => {
      if (mode === "create" && !row.quoteNo) row.quoteNo = genCode("QT");
      if (Array.isArray(row.items)) {
        const items = (row.items as { qty: number; rate: number }[]).map((i) => ({ ...i, qty: Number(i.qty) || 0, rate: Number(i.rate) || 0, amount: (Number(i.qty) || 0) * (Number(i.rate) || 0) }));
        row.items = items;
        row.subtotal = items.reduce((s, i) => s + i.amount, 0);
      }
      if (row.subtotal !== undefined) row.total = Math.max(0, Number(row.subtotal) - Number(row.discount ?? 0) + Number(row.tax ?? 0));
      return row;
    },
  },
  staff: { table: staff, module: "attendance", search: ["name", "designation", "phone"], dateCol: "createdAt" },
  attendance: { table: attendance, module: "attendance", search: ["status", "notes"], dateCol: "date" },
  payroll: {
    table: payroll,
    module: "payroll",
    search: ["month", "status"],
    dateCol: "createdAt",
    beforeWrite: (row) => {
      if (row.earned !== undefined && row.earned !== "") row.netPay = Math.round(Number(row.earned) + Number(row.allowances || 0) - Number(row.deductions || 0));
      return row;
    },
  },
  education: {
    table: educationVideos,
    module: "education",
    search: ["title", "category", "description", "audience"],
    dateCol: "createdAt",
    beforeWrite: (row, mode) => {
      if (row.youtubeUrl !== undefined) {
        const id = extractYoutubeId(row.youtubeUrl);
        if (!id) throw new HttpError(400, "Enter a valid YouTube link (watch, youtu.be, Shorts or embed URL)");
        row.youtubeId = id;
      } else if (mode === "create") {
        throw new HttpError(400, "A YouTube video link is required");
      }
      return row;
    },
  },
  testimonials: {
    table: testimonials,
    module: "settings",
    search: ["patientName", "treatment", "quote", "source"],
    dateCol: "createdAt",
    beforeWrite: (row, mode) => {
      if (row.patientName !== undefined && !String(row.patientName ?? "").trim()) throw new HttpError(400, "Patient name is required");
      if (row.rating !== undefined) row.rating = Math.min(5, Math.max(1, Math.round(Number(row.rating) || 5)));
      if (row.link !== undefined) {
        const raw = String(row.link ?? "").trim();
        if (raw) {
          let url: URL;
          try {
            url = new URL(raw.includes("://") ? raw : `https://${raw}`);
          } catch {
            throw new HttpError(400, "Enter a valid testimonial link (https://…)");
          }
          if (!["http:", "https:"].includes(url.protocol)) throw new HttpError(400, "Testimonial links must start with http:// or https://");
          row.link = url.toString();
          row.youtubeId = extractYoutubeId(row.link);
        } else {
          row.link = null;
          row.youtubeId = null;
        }
      }
      if (row.reviewDate !== undefined && !String(row.reviewDate ?? "").trim()) row.reviewDate = null;
      if (mode === "create" && !row.link && !String(row.quote ?? "").trim()) throw new HttpError(400, "Add a testimonial link or the patient's words");
      return row;
    },
  },
  campaigns: {
    table: campaigns,
    module: "notifications",
    search: ["name", "festivalKey", "titleEn", "titleHi", "offerBadge"],
    dateCol: "createdAt",
  },
};
