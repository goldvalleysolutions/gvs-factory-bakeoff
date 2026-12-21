# Architecture

`/factory-initialize` writes C4 diagrams here as Mermaid: `context.md`, `containers.md`, `components.md`. Decisions go in `adrs/NNNN-title.md`.

- [context.md](context.md): organizer and guest use Potluck. Email is outbox-only.
- [containers.md](containers.md): browser UI, Next.js server and in-process SQLite, deployed as one Docker service.
- [components.md](components.md): the route → service → repo layers from `docs/patterns.md`.

No ADRs are recorded yet.
