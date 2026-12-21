GATE: PASS
COMMIT: 7ed1b8e599d02dd07b444d26194077771b1b6cec
ROUND: 2
SYNCED: no

## Summary

- Every configured check passed
- Commands read from origin/duet2-v2

| Check | Result | Detail |
| --- | --- | --- |
| protected paths | pass |  |
| install | pass | `npm ci` · 12s |
| lint | pass | `npm run lint` · 2s |
| typecheck | pass | `npm run typecheck` · 2s |
| test | pass | `npm test` · 1s |
| e2e | pass | `npm run test:e2e` · 14s |
| build | pass | `npm run build` · 3s |
| audit | pass | `npm audit --audit-level=high` · 0s |
| secrets | pass | `gitleaks detect --no-banner` · 1s |
