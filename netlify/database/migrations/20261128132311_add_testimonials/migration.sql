CREATE TABLE "testimonials" (
	"id" serial PRIMARY KEY,
	"patient_name" text NOT NULL,
	"treatment" text,
	"rating" integer DEFAULT 5 NOT NULL,
	"quote" text,
	"link" text,
	"youtube_id" text,
	"source" text DEFAULT 'Google',
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
