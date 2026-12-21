# C4 level 3: Components of the Next.js server

Sources: `docs/patterns.md` (Layers), `app/`, `lib/`.

```mermaid
C4Component
  title Potluck: components inside the Next.js server

  Container(browser, "Browser UI", "React client components")
  ContainerDb(db, "SQLite", "better-sqlite3")

  Container_Boundary(next, "Next.js server") {
    Component(pages, "Pages", "app/page.tsx, app/e/[id]/page.tsx, app/e/[id]/manage/page.tsx", "Server components; load via findEventView; force-dynamic")
    Component(routes, "Route handlers", "app/api/**/route.ts", "Wrapped in handle(); readJson + Zod parse; call one service")
    Component(http, "HTTP helpers", "lib/http.ts, lib/route-params.ts", "handle(), json(), noContent(), readJson(), Params, key headers")
    Component(validation, "Validation", "lib/validation.ts (Zod 4)", "Request schemas and CATEGORIES")
    Component(services, "Services", "lib/services/events|slots|claims.ts", "Business rules, transactions, public shapes")
    Component(access, "Access checks", "lib/services/access.ts, lib/keys.ts", "assertOrganizer, assertClaimOwner, keysMatch, newKey, newId")
    Component(errors, "Errors", "lib/errors.ts", "AppError and ErrorCode to HTTP status")
    Component(mailer, "Mailer", "lib/mailer.ts", "sendEmail() to the outbox; publicBaseUrl()")
    Component(repos, "Repositories", "lib/db/*-repo.ts", "events, slots, claims and outbox SQL with bound parameters")
    Component(dbcore, "DB core", "lib/db/index.ts, lib/db/migrate.ts", "getDb() singleton, pragmas, migrations from db/migrations")
    Component(hooks, "Test hooks", "app/api/test-hooks/*, lib/test-hooks.ts", "Outbox read and reset; only with TEST_HOOKS=1")
  }

  Rel(browser, routes, "JSON via lib/api-client.ts")
  Rel(browser, pages, "GET HTML")
  Rel(pages, services, "findEventView")
  Rel(routes, http, "uses")
  Rel(routes, validation, "parse body")
  Rel(routes, services, "calls")
  Rel(services, access, "authorizes")
  Rel(services, errors, "throws AppError")
  Rel(services, repos, "reads and writes")
  Rel(services, mailer, "sends email")
  Rel(mailer, repos, "outboxRepo.insert")
  Rel(repos, dbcore, "getDb()")
  Rel(hooks, repos, "outboxRepo.list")
  Rel(dbcore, db, "SQL")
```

## Client side (`components/`)

| Component | Kind | Talks to |
| --- | --- | --- |
| `CreateEventForm` | client | `api.createEvent`; shows `CopyLink` ×2 |
| `EventBoard` (+ `SlotRow`) | client | `api.getEvent`, `api.removeClaim`, `claimKeys` |
| `ClaimForm` | client | `api.claimSlot`, `claimKeys.save` |
| `ManageEvent` | client | `api.updateEvent`, `api.addSlot`, `api.removeSlot`, `api.getEvent` |
| `CopyLink` | client | `navigator.clipboard` |
| `Button`, `Field`, `SelectField`, `Panel`, `Pill` | presentational | none |
