import { AppError } from "./errors";

/** Test-only endpoints exist only when TEST_HOOKS=1. */
export function assertTestHooksEnabled(): void {
  if (process.env.TEST_HOOKS !== "1") throw new AppError("NOT_FOUND", "Not found");
}
