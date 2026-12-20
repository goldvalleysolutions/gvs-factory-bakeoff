import { handle, json } from "@/lib/http";
import { assertTestHooksEnabled } from "@/lib/test-hooks";
import { outboxRepo } from "@/lib/db/outbox-repo";

export const GET = handle(async () => {
  assertTestHooksEnabled();
  return json({ messages: outboxRepo.list() });
});
