import { handle, noContent } from "@/lib/http";
import { assertTestHooksEnabled } from "@/lib/test-hooks";
import { getDb } from "@/lib/db/index";

/** Deletes every row in every table except the migration log. */
export const POST = handle(async () => {
  assertTestHooksEnabled();
  const db = getDb();
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT IN ('schema_migrations', 'sqlite_sequence')")
    .all() as { name: string }[];
  db.pragma("foreign_keys = OFF");
  db.transaction(() => {
    for (const { name } of tables) db.prepare(`DELETE FROM "${name}"`).run();
  })();
  db.pragma("foreign_keys = ON");
  return noContent();
});
