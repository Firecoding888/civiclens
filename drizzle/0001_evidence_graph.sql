CREATE TYPE "public"."ai_mode" AS ENUM('live_aws', 'demo_fallback');--> statement-breakpoint
CREATE TYPE "public"."confidence_tier" AS ENUM('auto_link', 'confirm_prompt', 'new_issue');--> statement-breakpoint
CREATE TYPE "public"."issue_category" AS ENUM('pothole', 'garbage', 'water_leakage', 'streetlight', 'drainage');--> statement-breakpoint
CREATE TYPE "public"."jurisdiction" AS ENUM('MCD', 'PWD', 'DJB', 'NDMC', 'DDA', 'Noida Authority', 'GMDA');--> statement-breakpoint
CREATE TYPE "public"."language_code" AS ENUM('en', 'hi', 'hinglish');--> statement-breakpoint
CREATE TYPE "public"."media_type" AS ENUM('photo', 'audio', 'text');--> statement-breakpoint
CREATE TYPE "public"."open311_status" AS ENUM('open', 'closed');--> statement-breakpoint
CREATE TYPE "public"."timeline_visibility" AS ENUM('public', 'internal');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('residents', 'moderators', 'analysts');--> statement-breakpoint
CREATE TYPE "public"."workflow_status" AS ENUM('reported', 'in_progress', 'needs_review', 'reopened', 'resolved', 'merged', 'rejected');--> statement-breakpoint
CREATE TABLE "ai_inferences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_id" uuid,
	"canonical_issue_id" uuid,
	"task_type" text NOT NULL,
	"model_id" text NOT NULL,
	"prompt_version" text NOT NULL,
	"mode" "ai_mode" DEFAULT 'demo_fallback' NOT NULL,
	"confidence" real NOT NULL,
	"factors_json" jsonb NOT NULL,
	"output_json" jsonb NOT NULL,
	"override_by_user_id" uuid,
	"override_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "canonical_issues" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"public_key" text NOT NULL,
	"title" text NOT NULL,
	"summary_en" text NOT NULL,
	"language" "language_code" NOT NULL,
	"category" "issue_category" NOT NULL,
	"open311_status" "open311_status" DEFAULT 'open' NOT NULL,
	"workflow_status" "workflow_status" DEFAULT 'reported' NOT NULL,
	"severity" integer NOT NULL,
	"ward_zone" text NOT NULL,
	"area_label" text NOT NULL,
	"jurisdiction" "jurisdiction" NOT NULL,
	"location" geography(Point,4326) NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"embedding" vector(1024),
	"embedding_model" text DEFAULT 'local-seeded-v1' NOT NULL,
	"evidence_count" integer DEFAULT 0 NOT NULL,
	"confirm_count" integer DEFAULT 0 NOT NULL,
	"unique_reporters" integer DEFAULT 0 NOT NULL,
	"corroboration_score" real DEFAULT 0 NOT NULL,
	"priority_index" real DEFAULT 0 NOT NULL,
	"is_canonical_highlight" boolean DEFAULT false NOT NULL,
	"merged_into_issue_id" uuid,
	"resolution_note" text,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "canonical_issues_public_key_unique" UNIQUE("public_key")
);
--> statement-breakpoint
CREATE TABLE "duplicate_candidates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_report_id" uuid,
	"source_issue_id" uuid,
	"candidate_issue_id" uuid NOT NULL,
	"geo_distance_meters" real NOT NULL,
	"vector_similarity" real NOT NULL,
	"category_match" boolean NOT NULL,
	"combined_score" real NOT NULL,
	"confidence_tier" "confidence_tier" NOT NULL,
	"embedding_model" text DEFAULT 'local-seeded-v1' NOT NULL,
	"resident_decision" text DEFAULT 'pending' NOT NULL,
	"moderator_decision" text DEFAULT 'pending' NOT NULL,
	"rationale_json" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "evidence_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"public_key" text NOT NULL,
	"report_id" uuid,
	"canonical_issue_id" uuid NOT NULL,
	"reporter_id" uuid,
	"media_type" "media_type" NOT NULL,
	"language" "language_code" NOT NULL,
	"original_text" text NOT NULL,
	"normalized_text_en" text NOT NULL,
	"s3_key" text,
	"public_asset_path" text,
	"transcript_text" text,
	"embedding" vector(1024),
	"embedding_model" text DEFAULT 'local-seeded-v1' NOT NULL,
	"hide_name_publicly" boolean DEFAULT false NOT NULL,
	"is_original_evidence" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "evidence_items_public_key_unique" UNIQUE("public_key")
);
--> statement-breakpoint
CREATE TABLE "issue_confirmations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"canonical_issue_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "issue_merges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_issue_id" uuid NOT NULL,
	"target_issue_id" uuid NOT NULL,
	"merged_by_user_id" uuid,
	"reason" text NOT NULL,
	"snapshot_json" jsonb NOT NULL,
	"is_reversed" boolean DEFAULT false NOT NULL,
	"reversed_at" timestamp with time zone,
	"reversed_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "issue_timeline_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"canonical_issue_id" uuid NOT NULL,
	"event_type" text NOT NULL,
	"visibility" timeline_visibility DEFAULT 'public' NOT NULL,
	"actor_user_id" uuid,
	"actor_label" text NOT NULL,
	"hide_actor_name" boolean DEFAULT false NOT NULL,
	"summary" text NOT NULL,
	"original_text" text,
	"normalized_text_en" text,
	"language" "language_code",
	"payload_json" jsonb NOT NULL,
	"status_from" text,
	"status_to" text,
	"status_notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reporter_id" uuid NOT NULL,
	"canonical_issue_id" uuid,
	"raw_text" text NOT NULL,
	"normalized_title_en" text NOT NULL,
	"normalized_summary_en" text NOT NULL,
	"language" "language_code" NOT NULL,
	"category" "issue_category" NOT NULL,
	"severity" integer NOT NULL,
	"location" geography(Point,4326) NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"hide_name_publicly" boolean DEFAULT false NOT NULL,
	"status" "workflow_status" DEFAULT 'reported' NOT NULL,
	"internal_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cognito_sub" text NOT NULL,
	"display_name" text NOT NULL,
	"email" text NOT NULL,
	"role" "user_role" DEFAULT 'residents' NOT NULL,
	"hide_name_publicly" boolean DEFAULT false NOT NULL,
	"is_seed_persona" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_profiles_cognito_sub_unique" UNIQUE("cognito_sub")
);
--> statement-breakpoint
ALTER TABLE "ai_inferences" ADD CONSTRAINT "ai_inferences_report_id_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_inferences" ADD CONSTRAINT "ai_inferences_canonical_issue_id_canonical_issues_id_fk" FOREIGN KEY ("canonical_issue_id") REFERENCES "public"."canonical_issues"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_inferences" ADD CONSTRAINT "ai_inferences_override_by_user_id_user_profiles_id_fk" FOREIGN KEY ("override_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "canonical_issues" ADD CONSTRAINT "canonical_issues_merged_into_issue_id_canonical_issues_id_fk" FOREIGN KEY ("merged_into_issue_id") REFERENCES "public"."canonical_issues"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "duplicate_candidates" ADD CONSTRAINT "duplicate_candidates_source_report_id_reports_id_fk" FOREIGN KEY ("source_report_id") REFERENCES "public"."reports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "duplicate_candidates" ADD CONSTRAINT "duplicate_candidates_source_issue_id_canonical_issues_id_fk" FOREIGN KEY ("source_issue_id") REFERENCES "public"."canonical_issues"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "duplicate_candidates" ADD CONSTRAINT "duplicate_candidates_candidate_issue_id_canonical_issues_id_fk" FOREIGN KEY ("candidate_issue_id") REFERENCES "public"."canonical_issues"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_items" ADD CONSTRAINT "evidence_items_report_id_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_items" ADD CONSTRAINT "evidence_items_canonical_issue_id_canonical_issues_id_fk" FOREIGN KEY ("canonical_issue_id") REFERENCES "public"."canonical_issues"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_items" ADD CONSTRAINT "evidence_items_reporter_id_user_profiles_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."user_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_confirmations" ADD CONSTRAINT "issue_confirmations_user_id_user_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_confirmations" ADD CONSTRAINT "issue_confirmations_canonical_issue_id_canonical_issues_id_fk" FOREIGN KEY ("canonical_issue_id") REFERENCES "public"."canonical_issues"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_merges" ADD CONSTRAINT "issue_merges_source_issue_id_canonical_issues_id_fk" FOREIGN KEY ("source_issue_id") REFERENCES "public"."canonical_issues"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_merges" ADD CONSTRAINT "issue_merges_target_issue_id_canonical_issues_id_fk" FOREIGN KEY ("target_issue_id") REFERENCES "public"."canonical_issues"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_merges" ADD CONSTRAINT "issue_merges_merged_by_user_id_user_profiles_id_fk" FOREIGN KEY ("merged_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_merges" ADD CONSTRAINT "issue_merges_reversed_by_user_id_user_profiles_id_fk" FOREIGN KEY ("reversed_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_timeline_events" ADD CONSTRAINT "issue_timeline_events_canonical_issue_id_canonical_issues_id_fk" FOREIGN KEY ("canonical_issue_id") REFERENCES "public"."canonical_issues"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_timeline_events" ADD CONSTRAINT "issue_timeline_events_actor_user_id_user_profiles_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_id_user_profiles_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."user_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_canonical_issue_id_canonical_issues_id_fk" FOREIGN KEY ("canonical_issue_id") REFERENCES "public"."canonical_issues"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_inferences_canonical_issue_idx" ON "ai_inferences" USING btree ("canonical_issue_id");--> statement-breakpoint
CREATE INDEX "canonical_issues_location_gist" ON "canonical_issues" USING gist ("location");--> statement-breakpoint
CREATE INDEX "canonical_issues_embedding_hnsw" ON "canonical_issues" USING hnsw ("embedding" vector_cosine_ops);--> statement-breakpoint
CREATE INDEX "canonical_issues_status_idx" ON "canonical_issues" USING btree ("open311_status","workflow_status");--> statement-breakpoint
CREATE INDEX "canonical_issues_category_jurisdiction_idx" ON "canonical_issues" USING btree ("category","jurisdiction");--> statement-breakpoint
CREATE INDEX "canonical_issues_merged_into_idx" ON "canonical_issues" USING btree ("merged_into_issue_id");--> statement-breakpoint
CREATE INDEX "duplicate_candidates_tier_decision_idx" ON "duplicate_candidates" USING btree ("confidence_tier","moderator_decision");--> statement-breakpoint
CREATE INDEX "evidence_items_canonical_issue_idx" ON "evidence_items" USING btree ("canonical_issue_id");--> statement-breakpoint
CREATE INDEX "evidence_items_reporter_idx" ON "evidence_items" USING btree ("reporter_id");--> statement-breakpoint
CREATE UNIQUE INDEX "issue_confirmations_user_issue_uidx" ON "issue_confirmations" USING btree ("user_id","canonical_issue_id");--> statement-breakpoint
CREATE INDEX "issue_merges_source_reversed_idx" ON "issue_merges" USING btree ("source_issue_id","is_reversed");--> statement-breakpoint
CREATE INDEX "issue_timeline_events_issue_visibility_created_idx" ON "issue_timeline_events" USING btree ("canonical_issue_id","visibility","created_at");--> statement-breakpoint
CREATE INDEX "reports_location_gist" ON "reports" USING gist ("location");--> statement-breakpoint
CREATE INDEX "reports_reporter_idx" ON "reports" USING btree ("reporter_id");--> statement-breakpoint
CREATE INDEX "reports_canonical_issue_idx" ON "reports" USING btree ("canonical_issue_id");