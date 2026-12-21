GATE: PASS
COMMIT: 2ebf9d40dbf196a0ef18b7e7c61630f1964527a5
ROUND: 2
SYNCED: no

## Summary

- Every configured check passed
- Commands read from origin/duet2-v2

| Check | Result | Detail |
| --- | --- | --- |
| protected paths | pass |  |
| install | pass | `npm ci` · 14s |
| lint | pass | `npm run lint` · 3s |
| typecheck | pass | `npm run typecheck` · 2s |
| test | pass | `npm test` · 1s |
| e2e | pass | `npm run test:e2e` · 13s |
| build | pass | `npm run build` · 4s |
| audit | pass | `npm audit --audit-level=high` · 0s |
| secrets | pass | `gitleaks detect --no-banner` · 1s |
