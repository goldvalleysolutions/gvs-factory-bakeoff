# Architecture

C4 diagrams as Mermaid, drawn from the code by `/factory-initialize`. Decisions go in `adrs/NNNN-title.md` (none recorded yet).

| File | Level | Shows |
| --- | --- | --- |
| `context.md` | C4 context | Organizer, guest, Potluck, and the (not yet connected) email provider |
| `containers.md` | C4 container | Browser client, Next.js server, SQLite file |
| `components.md` | C4 component | Layers inside the Next.js server: routes, services, repos, migrations, mailer |

Summary: one Next.js 16 App Router app. Server pages and `app/api/**/route.ts` handlers call `lib/services/*`, which call `lib/db/*-repo.ts` over a single better-sqlite3 connection. The browser talks to the API only through `lib/api-client.ts`. Email is written to an `outbox` table; nothing sends it yet.
