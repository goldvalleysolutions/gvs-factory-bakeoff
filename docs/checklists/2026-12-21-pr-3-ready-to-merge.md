# Ready to merge · gvs-factory-bakeoff PR #3

**Potluck: removing a claim now frees the spot, so the "N of M claimed" count always matches the people listed.** https://github.com/goldvalleysolutions/gvs-factory-bakeoff/pull/3
**Try it:** `docker compose up --build`, create an event with a slot that needs 2, claim as Ana, click "Remove my claim" (pill shows 0 of 2), then sign up Ben and Cy (pill shows 2 of 2, "I'll bring this" is gone, organizer page matches). No screenshot; the product owner already ran this hands-on and said OK on 2026-12-21.
**Checks:** head `e6ba773` squash-merged to `duet-v1` as `9d8698b` · Local verification PASS on this exact head (reviewer re-run; Playwright e2e: desktop 2/2, mobile N/A, no mobile project yet, a known TS-006 gap; docker build skipped at run time per TS-011 and covered by the human's `docker compose up --build`) · review round 1: all four lenses PASS, 0 kept, 5 dismissed (https://github.com/goldvalleysolutions/gvs-factory-bakeoff/pull/3#issuecomment-7912974657)
**Look at:** nothing special. No always-flagged items. The unused `slots.claimed_count` column stays until a follow-up brief drops it with a migration.
