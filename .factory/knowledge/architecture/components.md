# C4 components: Next.js server

```mermaid
C4Component
  title Potluck: components inside the Next.js server

  Container(browser, "Browser client", "React", "Calls api.* in lib/api-client.ts")
  ContainerDb(db, "SQLite", "better-sqlite3")

  Container_Boundary(server, "Next.js server") {
    Component(pages, "Server pages", "app/page.tsx, app/e/[id]/page.tsx, app/e/[id]/manage/page.tsx", "Load data via findEventView and render one client component")
    Component(routes, "API route handlers", "app/api/**/route.ts", "handle() wrapper, readJson + Zod parse, call a service, json()/noContent()")
    Component(testhooks, "Test hooks", "app/api/test-hooks/*", "outbox read and reset; 404 unless TEST_HOOKS=1")
    Component(http, "HTTP helpers", "lib/http.ts, lib/route-params.ts, lib/errors.ts", "AppError -> { error: { code, message } }; key headers")
    Component(validation, "Validation", "lib/validation.ts", "Zod schemas, CATEGORIES")
    Component(services, "Services", "lib/services/events.ts, slots.ts, claims.ts", "Business rules, transactions, public shapes")
    Component(access, "Access checks", "lib/services/access.ts, lib/keys.ts", "assertOrganizer, assertClaimOwner, keysMatch, newKey, newId")
    Component(mailer, "Mailer", "lib/mailer.ts", "sendEmail() to outbox, publicBaseUrl()")
    Component(repos, "Repositories", "lib/db/*-repo.ts", "SQL with bound parameters, one per table")
    Component(dbconn, "DB connection and migrations", "lib/db/index.ts, lib/db/migrate.ts, db/migrations/*.sql", "getDb() singleton, applies NNN_*.sql in order")
  }

  Rel(browser, routes, "JSON")
  Rel(browser, pages, "GET")
  Rel(pages, services, "findEventView")
  Rel(routes, http, "uses")
  Rel(routes, validation, "parse body")
  Rel(routes, services, "calls")
  Rel(testhooks, repos, "outboxRepo.list")
  Rel(testhooks, dbconn, "DELETE all tables")
  Rel(services, access, "checks keys")
  Rel(services, repos, "reads/writes")
  Rel(services, mailer, "sendEmail")
  Rel(mailer, repos, "outboxRepo.insert")
  Rel(repos, dbconn, "getDb()")
  Rel(dbconn, db, "SQL")
```
