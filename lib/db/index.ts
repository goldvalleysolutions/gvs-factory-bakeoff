import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { migrate } from "./migrate";

export type Db = Database.Database;

let instance: Db | null = null;

/** Returns the process-wide database, opening and migrating it on first use. */
export function getDb(): Db {
  if (instance) return instance;
  const file = process.env.DATABASE_PATH ?? "./data/potluck.db";
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  migrate(db);
  instance = db;
  return db;
}

/** Tests only: swap in a fresh in-memory database. */
export function useFreshTestDb(): Db {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  migrate(db);
  instance = db;
  return db;
}
