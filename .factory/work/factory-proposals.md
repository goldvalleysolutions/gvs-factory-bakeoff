# Factory proposals (deferred)

These are changes to the factory plugin itself, not this project. They're deferred, not applied; see `.factory/assumptions.md` (2026-12-21, /factory-update). Each one has the workaround used in this run.

## FP-1 · `merge` fails where GitHub GraphQL is blocked

- **Seen:** chat-organizer-remove-claim. `merge <id> --human` ran `gh pr merge <n> --squash`, which uses GraphQL. The Claude Code cloud proxy returns 403 for GraphQL.
- **Proposal:** on GitHub, merge through the REST endpoint `PUT repos/<owner>/<repo>/pulls/<n>/merge` with `merge_method`, or fall back to it when `gh pr merge` fails with the GraphQL 403.
- **Workaround:** the human merges the PR, and the factory runs `done <id> --pr <url>`.

## FP-2 · PR creation uses GraphQL, and `pr` accepts an empty URL

- **Seen:** chat-organizer-remove-claim. `gh pr create` failed with the same 403, and `pr <id> ""` was accepted without an error.
- **Proposal:** the ship guide (`stages/7-ship.md` step 4) opens PRs through the REST endpoint `POST repos/<owner>/<repo>/pulls`, and `pr` refuses an empty or non-URL argument.
- **Workaround:** open the PR with `gh api` (REST), then record it with `pr`.

## FP-3 · Guard hook flags short flags on non-push commands as a force push

- **Seen:** chat-remove-my-claim-error, and again during /factory-update. A Bash command that contains a push alongside an unrelated short `f` flag was blocked as "force push". This happened with `gh api` field flags, and once just from text in a heredoc that quoted such a command.
- **Proposal:** match the force flags only within the push invocation's own arguments, not anywhere in the command line or in heredoc bodies.
- **Workaround:** run the push as its own command, use the long `--raw-field` / `--field` forms with `gh api`, and write files that quote such commands with the editor tool rather than the shell.

## FP-4 · Each gate run leaves the tree dirty

- **Seen:** both items. `gate` rewrites `gate-r<N>.md`, `status.json` and telemetry, so each run needs a follow-up "factory: record gate" commit before the next stage. The run reports call this noise.
- **Proposal:** either the gate commits its own record files, or the clean-tree check and `gateHolds` ignore `.factory/work/<id>/{status.json,gate-*.md}` and `.factory/telemetry/`.
- **Workaround:** commit `.factory` changes after each gate. The engine accepts `.factory`-only commits after a passing gate.
