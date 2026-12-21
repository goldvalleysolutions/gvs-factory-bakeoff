GATE: PASS
COMMIT: 89f583f048d638e172eedc9f361eaa41443a1405
ROUND: 1
SYNCED: yes

## Summary

- Every configured check passed
- Commands read from origin/duet2-v2

| Check | Result | Detail |
| --- | --- | --- |
| sync with origin/duet2-v2 | pass |  |
| protected paths | pass |  |
| install | pass | `npm ci` · 12s |
| lint | pass | `npm run lint` · 2s |
| typecheck | pass | `npm run typecheck` · 1s |
| test | pass | `npm test` · 1s |
| e2e | pass | `npm run test:e2e` · 8s |
| build | pass | `npm run build` · 4s |
| audit | pass | `npm audit --audit-level=high` · 0s |
| secrets | pass | `gitleaks detect --no-banner` · 1s |
