GATE: PASS
COMMIT: 40051d842eca653299c55d3907c02caad4f6c88f
ROUND: 3
SYNCED: yes

## Summary

- Every configured check passed
- Commands read from origin/duet2-v2

| Check | Result | Detail |
| --- | --- | --- |
| sync with origin/duet2-v2 | pass |  |
| protected paths | pass |  |
| install | pass | `npm ci` · 13s |
| lint | pass | `npm run lint` · 2s |
| typecheck | pass | `npm run typecheck` · 2s |
| test | pass | `npm test` · 1s |
| e2e | pass | `npm run test:e2e` · 15s |
| build | pass | `npm run build` · 3s |
| audit | pass | `npm audit --audit-level=high` · 0s |
| secrets | pass | `gitleaks detect --no-banner` · 1s |
