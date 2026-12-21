GATE: PASS
COMMIT: f1ba230858f417772f0924844fe8b54a9894402a
ROUND: 1
SYNCED: no

## Summary

- Every configured check passed
- Commands read from origin/duet2-v2

| Check | Result | Detail |
| --- | --- | --- |
| protected paths | pass |  |
| install | pass | `npm ci` · 11s |
| lint | pass | `npm run lint` · 2s |
| typecheck | pass | `npm run typecheck` · 1s |
| test | pass | `npm test` · 1s |
| e2e | pass | `npm run test:e2e` · 10s |
| build | pass | `npm run build` · 3s |
| audit | pass | `npm audit --audit-level=high` · 0s |
| secrets | pass | `gitleaks detect --no-banner` · 1s |
