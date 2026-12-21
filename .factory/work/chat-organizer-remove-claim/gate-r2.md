GATE: PASS
COMMIT: ef6e50af8ec6a5faeb1e5f6fed47e4b2311e20f7
ROUND: 2
SYNCED: no

## Summary

- Every configured check passed
- Commands read from origin/duet2-v2

| Check | Result | Detail |
| --- | --- | --- |
| protected paths | pass |  |
| install | pass | `npm ci` · 13s |
| lint | pass | `npm run lint` · 3s |
| typecheck | pass | `npm run typecheck` · 2s |
| test | pass | `npm test` · 1s |
| e2e | pass | `npm run test:e2e` · 14s |
| build | pass | `npm run build` · 4s |
| audit | pass | `npm audit --audit-level=high` · 0s |
| secrets | pass | `gitleaks detect --no-banner` · 1s |
