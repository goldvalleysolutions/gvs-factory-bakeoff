# Ready to test · gvs-factory-bakeoff PR #16

**Potluck: organizers can remove any guest's claim from the organizer view, and the place opens up again.** https://github.com/goldvalleysolutions/gvs-factory-bakeoff/pull/16
**Try it (about 10 min):**
1. On `duet2-v1`, run `npm install && npm run dev` and open http://localhost:3000.
2. Create an event, click "Add what's needed", and add "Main dish" with how many set to 2.
3. Open the guest link in a second tab and sign up Ana (Lasagna) and Ben (Curry).
4. Back in the organizer tab, reload. Both claims are listed under "Main dish", each with a red **Remove**.
5. Click **Remove** next to Ben and press **Cancel**. Nothing changes.
6. Click **Remove** next to Ana and press **OK**. Ana disappears and the pill says **1 of 2 claimed**.
7. Reload the guest tab. Ana is gone and a new guest (Cy) can sign up, bringing it to **2 of 2 claimed**.
8. Error check: in the guest tab, click "Remove my claim" on Ben. Without reloading the organizer tab, remove Ben there. The organizer page shows "Claim not found".

Screenshots: [before](2026-12-21-organizer-remove-before.png) · [after, desktop](2026-12-21-organizer-remove-after.png) · [after, phone 390 px](2026-12-21-organizer-remove-after-phone.png)

**Checks:**
- Head `6e8adbe` was squash-merged to `duet2-v1` as `2c0f7a4`.
- Review round 2: Requirements / Architecture / UX / Security all PASS ([review](https://github.com/goldvalleysolutions/gvs-factory-bakeoff/pull/16#issuecomment-7927692346)). Round 1 had 2 kept findings, both resolved.
- Local verification on this head is **not all PASS**. The code, test, audit, gitleaks and Semgrep rows pass, and desktop Playwright passes 4/4 (mobile N/A, known TS-006 deviation). The container rows FAIL because this sandbox's proxy blocks `deb.debian.org`. This is a **recorded exception for PR #16 only**, accepted on your delegated judgement. It is not a container PASS.

**Look at:**
- **Permissions:** the organizer key can now delete claims, but only on its own event. Another event's key gets 403 and changes nothing. `docs/architecture-standards.md` BE-006 was updated (approved).
- **Copy (product decision):**
  - Dialog: "Remove Ana's claim? Their spot opens up again."
  - Button: "Remove" (screen readers announce "Remove Ana's claim").
  - API errors: "Claim key or organizer key required" (was "Claim key required") and "Not allowed to remove this claim" (was "Not your claim").
- **Still owed (separate briefs):**
  - Base image: 35 HIGH/CRITICAL trivy findings in the image's bundled npm.
  - Phone layout of slot rows (UI-011).
  - A mobile Playwright project (TS-006).
  - Focus is lost after a removal.

## Assumptions (accepted on the human's delegated judgement, 2026-12-21)

1. The container gate is a recorded exception for PR #16 only, as on PR #13. It's not a PASS and not a standing precedent.
2. Review round 2 counts as independent. The human relayed it as the result of a separate session, and that session reports it wrote none of the PR's code. Its caveat (the session ID linked in the PR body) is noted. If the human knows otherwise, rerun `gvs-review` before testing.
3. The broken screenshot links in the PR body (review D8, non-blocking) were not edited after merge. This checklist links the committed images instead.
4. `elapsed_hours` (about 1.2) is estimated from commit and PR timestamps, including time waiting for decisions.

`duet2-v1` → `main` is the human's merge. The factory never merges to `main`.
