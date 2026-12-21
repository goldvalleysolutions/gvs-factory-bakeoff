# .factory

This folder is the factory's profile for this project. It's created by `/factory-initialize` and changed through `/factory-update`.

| Path | What it holds |
| --- | --- |
| `config.yaml` | Commands, intake sources, budget per tier, environments |
| `knowledge/` | The project's standards, each rule with an ID. The single home for standards: agents read these, not scattered rule files |
| `work/<id>/` | One folder per work item: status, spec, explainer, test plan, questions, answers, run report |
| `audits/` | Reports from the on-demand audit skills |
| `overrides/` | Project-local replacements for factory skills or templates |
| `telemetry/` | Which skills and agents ran, for `/factory-update` |

Commit this folder, except `telemetry/` if you'd rather keep it local.
