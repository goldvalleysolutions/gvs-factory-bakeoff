GATE: PASS
COMMIT: 63ed6013fcc07c47189fcef69868692e08f3d308
ROUND: 3
SYNCED: no

## Summary

- Every configured check passed
- Commands read from origin/duet2-v2

| Check | Result | Detail |
| --- | --- | --- |
| protected paths | pass |  |
| install | pass | `npm ci` · 13s |
| lint | pass | `npm run lint` · 2s |
| typecheck | pass | `npm run typecheck` · 2s |
| test | pass | `npm test` · 1s |
| e2e | pass | `npm run test:e2e` · 15s |
| build | pass | `npm run build` · 4s |
| audit | pass | `npm audit --audit-level=high` · 0s |
| secrets | pass | `gitleaks detect --no-banner` · 1s |
