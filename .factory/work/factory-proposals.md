# Factory proposals

Improvements to the factory plugin (gvs-factory-v2) found while running it on this project. **Written proposals only:** the plugin is pinned for this run, so neither the plugin nor its local copy is changed, and no pull request is opened on gvs-factory-v2.

Assumptions (the product owner asked the factory to use its judgement, 2026-12-21):
- Both fixes are worth doing, so both are recorded as **accepted, deferred** rather than rejected.
- Where to apply: in the factory repo, as a pull request reviewed by its maintainers. Not as a local patch, because a local edit would drift from the pinned version.
- Until then, this project keeps working around both issues by hand, as described under each one.

## FP-1 · Build branches from `pipeline.base_branch`

- **Seen in:** `chat-claimed-count-after-remove`. This project integrates on `duet-v2`, never `main`.
- **Before:** `references/stages/4-build.md` step 1 says "Create the branch `<branch_prefix><id>` from the default branch". `7-ship.md` doesn't say which branch the pull request targets. The config template has no setting for an integration branch.
- **After:**
  - **`4-build.md` step 1:** "Create the branch `<branch_prefix><id>` from `pipeline.base_branch` when set, otherwise the default branch."
  - **`7-ship.md` step 3:** "Open the PR into `pipeline.base_branch` when set, otherwise the default branch."
  - **Config template:** add `base_branch: ""   # integration branch; empty means the repo default` under `pipeline`.
  - **`/factory-initialize`:** ask about it when the repo has a long-lived integration branch.
- **Workaround here:** `.factory/config.yaml` already sets `pipeline.base_branch: duet-v2`. Each build branches from it and opens its pull request into it, by hand.

## FP-2 · Force-push guardrail false positives

- **Seen in:** `/factory-update`, twice.
  1. One command ran a normal branch push and then `gh api … -f title=…` to open a pull request. The PreToolUse hook blocked it as a "force push".
  2. A heredoc that only wrote this file was blocked because its text quoted a force-push example.
- **Before:** the hook seems to match "push" and the short force flag anywhere in the command text, including inside quoted strings and heredoc bodies.
- **After:**
  - Ignore quoted strings and heredoc bodies.
  - Split the command line into separate commands (on `;`, `&&`, `||`, `|` and newlines).
  - Block only a `git push` command whose own arguments include the force flags (`--force`, its short form, `--force-with-lease`, `--force-if-includes`) or a refspec starting with `+`.
  - **Add tests:**
    - A forced push and a `+main` refspec push are blocked.
    - A normal push followed by `gh api … -f title=y` is allowed.
    - A heredoc containing that text is allowed.
- **Workaround here:** run the push and `gh api` as separate commands, and write files that mention force pushes with the editor, not a shell heredoc.
