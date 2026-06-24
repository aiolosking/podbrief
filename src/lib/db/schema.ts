import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

export const processingJobs = sqliteTable("processing_jobs", {
  id: text("id").primaryKey(),
  status: text("status", {
    enum: ["pending", "processing", "completed", "failed"],
  }).notNull().default("pending"),
  currentStep: integer("current_step").notNull().default(0),
  totalSteps: integer("total_steps").notNull().default(7),
  errorMessage: text("error_message"),
  inputType: text("input_type", {
    enum: ["url", "audio_upload", "transcript_upload"],
  }).notNull(),
  inputUrl: text("input_url"),
  platform: text("platform"),
  uploadedFileId: text("uploaded_file_id"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  completedAt: integer("completed_at", { mode: "timestamp" }),
});

export const episodes = sqliteTable("episodes", {
  id: text("id").primaryKey(),
  jobId: text("job_id")
    .notNull()
    .references(() => processingJobs.id),
  podcastName: text("podcast_name").notNull(),
  episodeTitle: text("episode_title").notNull(),
  hosts: text("hosts").notNull().default("[]"),
  guests: text("guests").notNull().default("[]"),
  publishedAt: integer("published_at", { mode: "timestamp" }),
  durationSeconds: integer("duration_seconds"),
  coverUrl: text("cover_url"),
  originalUrl: text("original_url"),
  description: text("description"),
});

export const transcriptSegments = sqliteTable("transcript_segments", {
  id: text("id").primaryKey(),
  episodeId: text("episode_id")
    .notNull()
    .references(() => episodes.id),
  startTime: real("start_time").notNull(),
  endTime: real("end_time").notNull(),
  speaker: text("speaker"),
  text: text("text").notNull(),
  source: text("source", {
    enum: ["rss", "asr", "upload"],
  }).notNull(),
  segmentIndex: integer("segment_index").notNull(),
});

export const analysisResults = sqliteTable("analysis_results", {
  id: text("id").primaryKey(),
  episodeId: text("episode_id")
    .notNull()
    .references(() => episodes.id),
  oneLineSummary: text("one_line_summary").notNull(),
  threeMinuteSummary: text("three_minute_summary").notNull(),
  keyInsights: text("key_insights").notNull().default("[]"),
  chapters: text("chapters").notNull().default("[]"),
  recommendedAudience: text("recommended_audience").notNull().default(""),
  worthFullListen: integer("worth_full_listen", { mode: "boolean" }).notNull().default(true),
  controversies: text("controversies").notNull().default("[]"),
  extractedEntities: text("extracted_entities").notNull().default("{}"),
  analysisStatus: text("analysis_status", {
    enum: ["pending", "processing", "completed", "failed"],
  }).notNull().default("pending"),
  isDemo: integer("is_demo", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});
