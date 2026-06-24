import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import path from "path";
import fs from "fs";

let _db: BetterSQLite3Database<typeof schema> | null = null;

function getDb(): BetterSQLite3Database<typeof schema> {
  if (_db) return _db;

  const dataDir = path.join(process.cwd(), ".data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const dbPath = path.join(dataDir, "podbrief.db");
  const sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS processing_jobs (
      id TEXT PRIMARY KEY,
      status TEXT NOT NULL DEFAULT 'pending',
      current_step INTEGER NOT NULL DEFAULT 0,
      total_steps INTEGER NOT NULL DEFAULT 7,
      error_message TEXT,
      input_type TEXT NOT NULL,
      input_url TEXT,
      platform TEXT,
      uploaded_file_id TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      completed_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS episodes (
      id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL REFERENCES processing_jobs(id),
      podcast_name TEXT NOT NULL,
      episode_title TEXT NOT NULL,
      hosts TEXT NOT NULL DEFAULT '[]',
      guests TEXT NOT NULL DEFAULT '[]',
      published_at INTEGER,
      duration_seconds INTEGER,
      cover_url TEXT,
      original_url TEXT,
      description TEXT
    );

    CREATE TABLE IF NOT EXISTS transcript_segments (
      id TEXT PRIMARY KEY,
      episode_id TEXT NOT NULL REFERENCES episodes(id),
      start_time REAL NOT NULL,
      end_time REAL NOT NULL,
      speaker TEXT,
      text TEXT NOT NULL,
      source TEXT NOT NULL,
      segment_index INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS analysis_results (
      id TEXT PRIMARY KEY,
      episode_id TEXT NOT NULL REFERENCES episodes(id),
      one_line_summary TEXT NOT NULL,
      three_minute_summary TEXT NOT NULL,
      key_insights TEXT NOT NULL DEFAULT '[]',
      chapters TEXT NOT NULL DEFAULT '[]',
      recommended_audience TEXT NOT NULL DEFAULT '',
      worth_full_listen INTEGER NOT NULL DEFAULT 1,
      controversies TEXT NOT NULL DEFAULT '[]',
      extracted_entities TEXT NOT NULL DEFAULT '{}',
      analysis_status TEXT NOT NULL DEFAULT 'pending',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_episodes_job_id ON episodes(job_id);
    CREATE INDEX IF NOT EXISTS idx_transcript_segments_episode_id ON transcript_segments(episode_id);
    CREATE INDEX IF NOT EXISTS idx_analysis_results_episode_id ON analysis_results(episode_id);

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);

  _db = drizzle(sqlite, { schema });
  return _db;
}

export const db = new Proxy({} as BetterSQLite3Database<typeof schema>, {
  get(_target, prop, receiver) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, receiver);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export type DB = typeof db;
