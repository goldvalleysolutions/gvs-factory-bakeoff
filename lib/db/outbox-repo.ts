import { getDb } from "./index";

export interface OutboxMessage {
  to: string;
  subject: string;
  body: string;
  createdAt: string;
}

export const outboxRepo = {
  insert(message: OutboxMessage): void {
    getDb()
      .prepare("INSERT INTO outbox (to_address, subject, body, created_at) VALUES (?, ?, ?, ?)")
      .run(message.to, message.subject, message.body, message.createdAt);
  },

  list(): OutboxMessage[] {
    const rows = getDb()
      .prepare("SELECT to_address, subject, body, created_at FROM outbox ORDER BY id")
      .all() as { to_address: string; subject: string; body: string; created_at: string }[];
    return rows.map((r) => ({ to: r.to_address, subject: r.subject, body: r.body, createdAt: r.created_at }));
  },
};
