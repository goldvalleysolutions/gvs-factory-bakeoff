# Architecture

C4 diagrams as Mermaid, drawn from the code at initialize. Decisions go in `adrs/NNNN-title.md` (none recorded yet).

| File | Level | Shows |
| --- | --- | --- |
| `context.md` | C4 context | Organizer, guest, Potluck, and the (not yet connected) email recipient |
| `containers.md` | C4 container | Browser app, Next.js server, SQLite file on the `potluck-data` volume |
| `components.md` | C4 component | Route handlers, services, repos, migrations, client components |

## Summary

- One Next.js 16 App Router process serves both the pages and the JSON API (`app/api/**`). Source: `README.md`, `docs/patterns.md`.
- Layering inside the server: `route.ts` (HTTP, `handle()`, Zod) → `lib/services/*` (rules, access checks, public shapes) → `lib/db/*-repo.ts` (SQL) → SQLite. See BE-001 to BE-011.
- No accounts. Access is by capability keys: the organizer key (in the organizer link) and per-claim keys (in the guest's `localStorage`). See SEC-005 to SEC-010.
- Email is an outbox table only; no provider is wired up (`lib/mailer.ts`).
- Deployed as one Docker container (standalone Next server, non-root) with SQLite on a volume; migrations run on first database use.

## ADRs

Nothing found: no decision records exist in the repo.
