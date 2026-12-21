# Ready to test · gvs-factory-bakeoff PR #13

**Potluck: the claimed count now drops when someone removes their claim, and slots can always fill to capacity.** https://github.com/goldvalleysolutions/gvs-factory-bakeoff/pull/13
**Try it (about 5 min):** on `duet2-v1`, run `npm install && npm run dev`, open http://localhost:3000, and create an event with "Main dish", how many 2. Open the guest link, sign up as Ana, click "Remove my claim" and check the pill says **0 of 2 claimed**. Then sign up Ben and Cy, and check it says **2 of 2 claimed** with no "already covered" error. Screenshots: [after removing Ana](2026-12-21-pr13-after-remove.png) · [Ben and Cy filled](2026-12-21-pr13-refilled.png)
**Checks:** head `faf9da3` squash-merged to `duet2-v1` as `046d18e`. Review round 1: Requirements / Architecture / UX / Security all PASS ([review](https://github.com/goldvalleysolutions/gvs-factory-bakeoff/pull/13#issuecomment-7926579413)). Local verification on this head is **not all PASS**: the code, test, gitleaks and Semgrep rows pass, desktop Playwright passes 2/2 (mobile N/A, known TS-006 deviation), and the container rows FAIL because this sandbox's proxy blocks `deb.debian.org`. This is a **recorded exception**, accepted on your delegated judgement, not a container PASS.
**Look at:**
- **Migration / production data:** `002_recount_claimed.sql` resets every wrong `claimed_count` to the real number of claims on first start. It can only be undone by restoring a DB backup. To try it: on a copy of an old DB with a "ghost" count, start the app and check the pill now matches the people listed.
- **Container gate exception + base image:** trivy finds 35 HIGH/CRITICAL issues, all in the Node base image's bundled npm (already on `duet2-v1`). A follow-up brief is owed: "Clear HIGH/CRITICAL findings in the runtime image". If you want a real container PASS, run `scripts/verify-local.sh` with normal network access.

## Outcome (2026-12-21)

- Hands-on test: **OK** (human).
- Assumptions, accepted on the human's delegated judgement:
  1. The container gate stays a recorded exception for this change. It's not a PASS, and it's not a precedent: the next change that needs the container gate should run `verify-local.sh` where `deb.debian.org` is reachable. The base-image findings still need the follow-up brief.
  2. Ship checklists and their screenshots live in `docs/checklists/`.
  3. `elapsed_hours` (0.4) is estimated from session timestamps. `hours_waiting_on_mike` is 0.0: about one minute from merge to OK.
- `duet2-v1` → `main` is the human's merge. The factory never merges to `main`.
