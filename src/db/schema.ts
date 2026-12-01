import {
  pgTable,
  serial,
  text,
  timestamp,
  integer,
  boolean,
  date,
  doublePrecision,
  jsonb,
} from "drizzle-orm/pg-core";

export const roles = pgTable("roles", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  permissions: jsonb("permissions").$type<Record<string, string[]>>().notNull().default({}),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  phone: text("phone"),
  roleId: integer("role_id"),
  /** All roles assigned to the user; permissions are combined. roleId mirrors the first one. */
  roleIds: jsonb("role_ids").$type<number[]>().notNull().default([]),
  isSuperAdmin: boolean("is_super_admin").default(false).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const patients = pgTable("patients", {
  id: serial("id").primaryKey(),
  patientCode: text("patient_code"),
  firstName: text("first_name").notNull(),
  lastName: text("last_name"),
  email: text("email"),
  phone: text("phone"),
  gender: text("gender"),
  dob: date("dob"),
  age: integer("age"),
  address: text("address"),
  city: text("city"),
  bloodGroup: text("blood_group"),
  allergies: text("allergies"),
  medicalHistory: text("medical_history"),
  notes: text("notes"),
  source: text("source").default("walk-in"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const appointments = pgTable("appointments", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id"),
  patientName: text("patient_name").notNull(),
  phone: text("phone"),
  email: text("email"),
  dentist: text("dentist"),
  date: date("date").notNull(),
  time: text("time").notNull(),
  treatmentType: text("treatment_type"),
  status: text("status").default("pending").notNull(),
  source: text("source").default("walk-in"),
  notes: text("notes"),
  isRead: boolean("is_read").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const treatments = pgTable("treatments", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category"),
  price: doublePrecision("price").default(0).notNull(),
  durationMinutes: integer("duration_minutes").default(30),
  description: text("description"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const treatmentRecords = pgTable("treatment_records", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").notNull(),
  appointmentId: integer("appointment_id"),
  treatmentId: integer("treatment_id"),
  treatmentName: text("treatment_name"),
  toothNumbers: text("tooth_numbers"),
  chiefComplaint: text("chief_complaint"),
  diagnosis: text("diagnosis"),
  procedureNotes: text("procedure_notes"),
  prescription: text("prescription"),
  dentist: text("dentist"),
  date: date("date").notNull(),
  status: text("status").default("in-progress"),
  cost: doublePrecision("cost").default(0),
  followUpDate: date("follow_up_date"),
  followUpTime: text("follow_up_time").default("10:00"),
  followUpAppointmentId: integer("follow_up_appointment_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const educationVideos = pgTable("education_videos", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  category: text("category").default("General"),
  description: text("description"),
  youtubeUrl: text("youtube_url").notNull(),
  youtubeId: text("youtube_id").notNull(),
  audience: text("audience").default("Everyone"),
  isFeatured: boolean("is_featured").default(false).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const testimonials = pgTable("testimonials", {
  id: serial("id").primaryKey(),
  patientName: text("patient_name").notNull(),
  treatment: text("treatment"),
  rating: integer("rating").default(5).notNull(),
  quote: text("quote"),
  link: text("link"),
  youtubeId: text("youtube_id"),
  source: text("source").default("Google"),
  reviewDate: date("review_date"),
  isActive: boolean("is_active").default(true).notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type InvoiceItem = { description: string; qty: number; rate: number; amount: number };

export const invoices = pgTable("invoices", {
  id: serial("id").primaryKey(),
  invoiceNo: text("invoice_no"),
  patientId: integer("patient_id").notNull(),
  date: date("date").notNull(),
  dueDate: date("due_date"),
  items: jsonb("items").$type<InvoiceItem[]>().default([]).notNull(),
  subtotal: doublePrecision("subtotal").default(0).notNull(),
  discount: doublePrecision("discount").default(0).notNull(),
  tax: doublePrecision("tax").default(0).notNull(),
  total: doublePrecision("total").default(0).notNull(),
  paid: doublePrecision("paid").default(0).notNull(),
  status: text("status").default("unpaid").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  invoiceId: integer("invoice_id"),
  patientId: integer("patient_id"),
  amount: doublePrecision("amount").default(0).notNull(),
  method: text("method").default("cash"),
  date: date("date").notNull(),
  reference: text("reference"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const consentTemplates = pgTable("consent_templates", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  category: text("category"),
  body: text("body").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const patientConsents = pgTable("patient_consents", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").notNull(),
  templateId: integer("template_id"),
  title: text("title").notNull(),
  content: text("content").notNull(),
  signature: text("signature"),
  signedBy: text("signed_by"),
  signedAt: timestamp("signed_at"),
  status: text("status").default("pending").notNull(),
  witness: text("witness"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const inventory = pgTable("inventory", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category"),
  sku: text("sku"),
  quantity: integer("quantity").default(0).notNull(),
  unit: text("unit").default("pcs"),
  reorderLevel: integer("reorder_level").default(5),
  unitCost: doublePrecision("unit_cost").default(0),
  supplier: text("supplier"),
  expiryDate: date("expiry_date"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const expenses = pgTable("expenses", {
  id: serial("id").primaryKey(),
  category: text("category").notNull(),
  description: text("description"),
  amount: doublePrecision("amount").default(0).notNull(),
  date: date("date").notNull(),
  paidTo: text("paid_to"),
  method: text("method").default("cash"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id"),
  channel: text("channel").notNull(),
  type: text("type").notNull(),
  recipient: text("recipient").notNull(),
  subject: text("subject"),
  message: text("message").notNull(),
  status: text("status").default("queued").notNull(),
  link: text("link"),
  error: text("error"),
  sentBy: text("sent_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const medications = pgTable("medications", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  genericName: text("generic_name"),
  drugClass: text("drug_class"),
  form: text("form").default("Tab."),
  strength: text("strength"),
  dosage: text("dosage"),
  frequency: text("frequency"),
  duration: text("duration"),
  instructions: text("instructions"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const treatmentMedications = pgTable("treatment_medications", {
  id: serial("id").primaryKey(),
  treatmentId: integer("treatment_id").notNull(),
  medicationId: integer("medication_id").notNull(),
  dosage: text("dosage"),
  frequency: text("frequency"),
  duration: text("duration"),
  instructions: text("instructions"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const drugInteractions = pgTable("drug_interactions", {
  id: serial("id").primaryKey(),
  type: text("type").default("drug-drug").notNull(),
  itemA: text("item_a").notNull(),
  itemB: text("item_b").notNull(),
  severity: text("severity").default("moderate"),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const quotes = pgTable("quotes", {
  id: serial("id").primaryKey(),
  quoteNo: text("quote_no"),
  patientId: integer("patient_id").notNull(),
  date: date("date").notNull(),
  validUntil: date("valid_until"),
  items: jsonb("items").$type<InvoiceItem[]>().default([]).notNull(),
  subtotal: doublePrecision("subtotal").default(0).notNull(),
  discount: doublePrecision("discount").default(0).notNull(),
  tax: doublePrecision("tax").default(0).notNull(),
  total: doublePrecision("total").default(0).notNull(),
  status: text("status").default("draft").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const staff = pgTable("staff", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  designation: text("designation"),
  phone: text("phone"),
  email: text("email"),
  monthlySalary: doublePrecision("monthly_salary").default(0).notNull(),
  joinDate: date("join_date"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const attendance = pgTable("attendance", {
  id: serial("id").primaryKey(),
  staffId: integer("staff_id").notNull(),
  date: date("date").notNull(),
  status: text("status").default("present").notNull(),
  checkIn: text("check_in"),
  checkOut: text("check_out"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const payroll = pgTable("payroll", {
  id: serial("id").primaryKey(),
  staffId: integer("staff_id").notNull(),
  month: text("month").notNull(),
  workingDays: integer("working_days").default(0),
  payableDays: doublePrecision("payable_days").default(0),
  absentDays: integer("absent_days").default(0),
  halfDays: integer("half_days").default(0),
  leaveDays: integer("leave_days").default(0),
  monthlySalary: doublePrecision("monthly_salary").default(0),
  earned: doublePrecision("earned").default(0),
  allowances: doublePrecision("allowances").default(0),
  deductions: doublePrecision("deductions").default(0),
  netPay: doublePrecision("net_pay").default(0),
  status: text("status").default("pending").notNull(),
  paidOn: date("paid_on"),
  method: text("method"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const campaigns = pgTable("campaigns", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  festivalKey: text("festival_key").default("custom").notNull(),
  language: text("language").default("bilingual").notNull(),
  aspect: text("aspect").default("square").notNull(),
  titleEn: text("title_en").notNull(),
  titleHi: text("title_hi"),
  subtitleEn: text("subtitle_en"),
  subtitleHi: text("subtitle_hi"),
  messageEn: text("message_en"),
  messageHi: text("message_hi"),
  offerBadge: text("offer_badge"),
  gradientFrom: text("gradient_from").default("#0fb5b1"),
  gradientTo: text("gradient_to").default("#154f9c"),
  accentColor: text("accent_color").default("#d4a017"),
  motif: text("motif").default("sparkles"),
  whatsappMessage: text("whatsapp_message").notNull(),
  posterDataUrl: text("poster_data_url"),
  createdBy: text("created_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
