GATE: PASS
COMMIT: 0085d9bb4bf997a3325b1a40ff9271cd2a464008
ROUND: 3
SYNCED: yes

## Summary

- Every configured check passed
- Commands read from origin/duet2-v2

| Check | Result | Detail |
| --- | --- | --- |
| sync with origin/duet2-v2 | pass |  |
| protected paths | pass |  |
| install | pass | `npm ci` · 11s |
| lint | pass | `npm run lint` · 2s |
| typecheck | pass | `npm run typecheck` · 1s |
| test | pass | `npm test` · 1s |
| e2e | pass | `npm run test:e2e` · 13s |
| build | pass | `npm run build` · 3s |
| audit | pass | `npm audit --audit-level=high` · 0s |
| secrets | pass | `gitleaks detect --no-banner` · 1s |
