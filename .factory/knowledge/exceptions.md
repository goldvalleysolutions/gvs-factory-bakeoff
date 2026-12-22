# Exceptions

<!-- Cases the gate's quality floor allows: a rule (suppression, skipped-test, empty-catch, deleted-test,
assertions-removed, or * for all) and a path glob, with the reason, an owner and an expiry date (YYYY-MM-DD).
The gate reads this file from the base branch, so a work branch can't add its own exception.
An expired row allows nothing. Add or change rows only through /factory-update. -->

| Rule | Path | Reason | Owner | Expires |
| --- | --- | --- | --- | --- |
| suppression | components/EventBoard.tsx | `react-hooks/set-state-in-effect`: claim keys live in `localStorage`, which exists only in the browser (Q7 = a, assumption at initialize; refactor to `useSyncExternalStore` when the file is next reworked) | product owner | 2027-06-30 |

Existing cases found at initialize:

- `suppression` in `components/EventBoard.tsx:23`: `eslint-disable-next-line react-hooks/set-state-in-effect`, with the reason in a comment (claim keys live in `localStorage`, which exists only in the browser).
- `empty-catch`-like blocks that return a fallback on purpose: `lib/claim-keys.ts` (`read()` returns `{}` on bad JSON), `lib/http.ts` (`readJson` rethrows as `AppError`). Neither is empty; listed for completeness.

No skipped tests, `@ts-ignore` or `@ts-expect-error` found.

