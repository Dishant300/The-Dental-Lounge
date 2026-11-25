CREATE TABLE "appointments" (
	"id" serial PRIMARY KEY,
	"patient_id" integer,
	"patient_name" text NOT NULL,
	"phone" text,
	"email" text,
	"dentist" text,
	"date" date NOT NULL,
	"time" text NOT NULL,
	"treatment_type" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"source" text DEFAULT 'walk-in',
	"notes" text,
	"is_read" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attendance" (
	"id" serial PRIMARY KEY,
	"staff_id" integer NOT NULL,
	"date" date NOT NULL,
	"status" text DEFAULT 'present' NOT NULL,
	"check_in" text,
	"check_out" text,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "campaigns" (
	"id" serial PRIMARY KEY,
	"name" text NOT NULL,
	"festival_key" text DEFAULT 'custom' NOT NULL,
	"language" text DEFAULT 'bilingual' NOT NULL,
	"aspect" text DEFAULT 'square' NOT NULL,
	"title_en" text NOT NULL,
	"title_hi" text,
	"subtitle_en" text,
	"subtitle_hi" text,
	"message_en" text,
	"message_hi" text,
	"offer_badge" text,
	"gradient_from" text DEFAULT '#0fb5b1',
	"gradient_to" text DEFAULT '#154f9c',
	"accent_color" text DEFAULT '#d4a017',
	"motif" text DEFAULT 'sparkles',
	"whatsapp_message" text NOT NULL,
	"poster_data_url" text,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "consent_templates" (
	"id" serial PRIMARY KEY,
	"title" text NOT NULL,
	"category" text,
	"body" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "drug_interactions" (
	"id" serial PRIMARY KEY,
	"type" text DEFAULT 'drug-drug' NOT NULL,
	"item_a" text NOT NULL,
	"item_b" text NOT NULL,
	"severity" text DEFAULT 'moderate',
	"description" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "education_videos" (
	"id" serial PRIMARY KEY,
	"title" text NOT NULL,
	"category" text DEFAULT 'General',
	"description" text,
	"youtube_url" text NOT NULL,
	"youtube_id" text NOT NULL,
	"audience" text DEFAULT 'Everyone',
	"is_featured" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "expenses" (
	"id" serial PRIMARY KEY,
	"category" text NOT NULL,
	"description" text,
	"amount" double precision DEFAULT 0 NOT NULL,
	"date" date NOT NULL,
	"paid_to" text,
	"method" text DEFAULT 'cash',
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory" (
	"id" serial PRIMARY KEY,
	"name" text NOT NULL,
	"category" text,
	"sku" text,
	"quantity" integer DEFAULT 0 NOT NULL,
	"unit" text DEFAULT 'pcs',
	"reorder_level" integer DEFAULT 5,
	"unit_cost" double precision DEFAULT 0,
	"supplier" text,
	"expiry_date" date,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invoices" (
	"id" serial PRIMARY KEY,
	"invoice_no" text,
	"patient_id" integer NOT NULL,
	"date" date NOT NULL,
	"due_date" date,
	"items" jsonb DEFAULT '[]' NOT NULL,
	"subtotal" double precision DEFAULT 0 NOT NULL,
	"discount" double precision DEFAULT 0 NOT NULL,
	"tax" double precision DEFAULT 0 NOT NULL,
	"total" double precision DEFAULT 0 NOT NULL,
	"paid" double precision DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'unpaid' NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "medications" (
	"id" serial PRIMARY KEY,
	"name" text NOT NULL,
	"generic_name" text,
	"drug_class" text,
	"form" text DEFAULT 'Tab.',
	"strength" text,
	"dosage" text,
	"frequency" text,
	"duration" text,
	"instructions" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" serial PRIMARY KEY,
	"patient_id" integer,
	"channel" text NOT NULL,
	"type" text NOT NULL,
	"recipient" text NOT NULL,
	"subject" text,
	"message" text NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"link" text,
	"error" text,
	"sent_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "patient_consents" (
	"id" serial PRIMARY KEY,
	"patient_id" integer NOT NULL,
	"template_id" integer,
	"title" text NOT NULL,
	"content" text NOT NULL,
	"signature" text,
	"signed_by" text,
	"signed_at" timestamp,
	"status" text DEFAULT 'pending' NOT NULL,
	"witness" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "patients" (
	"id" serial PRIMARY KEY,
	"patient_code" text,
	"first_name" text NOT NULL,
	"last_name" text,
	"email" text,
	"phone" text,
	"gender" text,
	"dob" date,
	"age" integer,
	"address" text,
	"city" text,
	"blood_group" text,
	"allergies" text,
	"medical_history" text,
	"notes" text,
	"source" text DEFAULT 'walk-in',
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" serial PRIMARY KEY,
	"invoice_id" integer,
	"patient_id" integer,
	"amount" double precision DEFAULT 0 NOT NULL,
	"method" text DEFAULT 'cash',
	"date" date NOT NULL,
	"reference" text,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payroll" (
	"id" serial PRIMARY KEY,
	"staff_id" integer NOT NULL,
	"month" text NOT NULL,
	"working_days" integer DEFAULT 0,
	"payable_days" double precision DEFAULT 0,
	"absent_days" integer DEFAULT 0,
	"half_days" integer DEFAULT 0,
	"leave_days" integer DEFAULT 0,
	"monthly_salary" double precision DEFAULT 0,
	"earned" double precision DEFAULT 0,
	"allowances" double precision DEFAULT 0,
	"deductions" double precision DEFAULT 0,
	"net_pay" double precision DEFAULT 0,
	"status" text DEFAULT 'pending' NOT NULL,
	"paid_on" date,
	"method" text,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quotes" (
	"id" serial PRIMARY KEY,
	"quote_no" text,
	"patient_id" integer NOT NULL,
	"date" date NOT NULL,
	"valid_until" date,
	"items" jsonb DEFAULT '[]' NOT NULL,
	"subtotal" double precision DEFAULT 0 NOT NULL,
	"discount" double precision DEFAULT 0 NOT NULL,
	"tax" double precision DEFAULT 0 NOT NULL,
	"total" double precision DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "roles" (
	"id" serial PRIMARY KEY,
	"name" text NOT NULL,
	"description" text,
	"permissions" jsonb DEFAULT '{}' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY,
	"value" jsonb NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "staff" (
	"id" serial PRIMARY KEY,
	"name" text NOT NULL,
	"designation" text,
	"phone" text,
	"email" text,
	"monthly_salary" double precision DEFAULT 0 NOT NULL,
	"join_date" date,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "treatment_medications" (
	"id" serial PRIMARY KEY,
	"treatment_id" integer NOT NULL,
	"medication_id" integer NOT NULL,
	"dosage" text,
	"frequency" text,
	"duration" text,
	"instructions" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "treatment_records" (
	"id" serial PRIMARY KEY,
	"patient_id" integer NOT NULL,
	"appointment_id" integer,
	"treatment_id" integer,
	"treatment_name" text,
	"tooth_numbers" text,
	"chief_complaint" text,
	"diagnosis" text,
	"procedure_notes" text,
	"prescription" text,
	"dentist" text,
	"date" date NOT NULL,
	"status" text DEFAULT 'in-progress',
	"cost" double precision DEFAULT 0,
	"follow_up_date" date,
	"follow_up_time" text DEFAULT '10:00',
	"follow_up_appointment_id" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "treatments" (
	"id" serial PRIMARY KEY,
	"name" text NOT NULL,
	"category" text,
	"price" double precision DEFAULT 0 NOT NULL,
	"duration_minutes" integer DEFAULT 30,
	"description" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY,
	"name" text NOT NULL,
	"email" text NOT NULL UNIQUE,
	"password_hash" text NOT NULL,
	"phone" text,
	"role_id" integer,
	"is_super_admin" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
