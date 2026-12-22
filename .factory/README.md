# .factory

This folder is the factory's profile for this project. It's created by `/factory-initialize` and changed through `/factory-update`.

| Path | What it holds |
| --- | --- |
| `config.yaml` | Commands, intake sources, budget per tier, environments |
| `knowledge/` | The project's standards, each rule with an ID. The single home for standards: agents read these, not scattered rule files |
| `audits/` | Reports from the on-demand audit skills |
| `overrides/` | Project-local replacements for factory skills or templates |
| `state/` | The factory's own state, never committed: one folder per work item under `work/<id>/` (status, spec, test plan and results, review, explainer, evidence), `work/backlog.md`, `telemetry/` and `board.json`. It lives elsewhere when the harness sets `FACTORY_STATE_DIR` |

Commit this folder except `state/`, which `.gitignore` already leaves out. Whatever runs the factory keeps `state/` durable: see the plugin's `HARNESS.md`.
