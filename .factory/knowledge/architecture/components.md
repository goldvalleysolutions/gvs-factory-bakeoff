# C4 components: Next.js server and browser UI

```mermaid
C4Component
  title Potluck: components

  Container_Boundary(ui, "Browser UI (components/)") {
    Component(pages, "Pages", "app/page.tsx, app/e/[id]/page.tsx, app/e/[id]/manage/page.tsx", "Server components: call findEventView, pass the view to one client component (FE-001)")
    Component(clientComps, "Client components", "EventBoard, ManageEvent, CreateEventForm, ClaimForm, CopyLink", "use client; refresh from the API after changes (FE-004)")
    Component(uiKit, "UI kit", "Button, Field, SelectField, Panel, Pill + app/globals.css tokens", "Style guide UI-001 to UI-013")
    Component(apiClient, "API client", "lib/api-client.ts", "The only fetch caller; ApiError (FE-003)")
    Component(claimKeys, "Claim key store", "lib/claim-keys.ts", "localStorage potluck:claims (FE-005)")
  }

  Container_Boundary(srv, "Next.js server") {
    Component(routes, "Route handlers", "app/api/**/route.ts", "handle(), readJson, Zod parse, json/noContent (BE-001, BE-012 to BE-014)")
    Component(http, "HTTP helpers", "lib/http.ts, lib/route-params.ts", "Error shape, params, key headers")
    Component(validation, "Schemas", "lib/validation.ts", "Zod schemas, CATEGORIES (BE-002)")
    Component(services, "Services", "lib/services/events.ts, slots.ts, claims.ts", "Business rules, transactions, public shapes (BE-007, BE-008)")
    Component(access, "Access checks", "lib/services/access.ts, lib/keys.ts", "assertOrganizer, assertClaimOwner, keysMatch, newKey (BE-006)")
    Component(errors, "Errors", "lib/errors.ts", "AppError, ErrorCode to status (BE-003)")
    Component(mailer, "Mailer", "lib/mailer.ts", "sendEmail to outbox, publicBaseUrl (BE-009)")
    Component(repos, "Repos", "lib/db/events-repo.ts, slots-repo.ts, claims-repo.ts, outbox-repo.ts", "SQL only, one per table (BE-004)")
    Component(dbCore, "DB core", "lib/db/index.ts, lib/db/migrate.ts", "getDb singleton, useFreshTestDb, migrations from db/migrations/")
    Component(testHooks, "Test hooks", "app/api/test-hooks/*, lib/test-hooks.ts", "Outbox read and full reset; only with TEST_HOOKS=1 (BE-011)")
  }

  ContainerDb(db, "SQLite", "events, slots, claims, outbox, schema_migrations")

  Rel(pages, services, "findEventView (server side)")
  Rel(pages, clientComps, "initial EventView")
  Rel(clientComps, uiKit, "renders")
  Rel(clientComps, apiClient, "calls")
  Rel(clientComps, claimKeys, "save, get, forget")
  Rel(apiClient, routes, "HTTP JSON")
  Rel(routes, http, "uses")
  Rel(routes, validation, "parse body")
  Rel(routes, services, "calls")
  Rel(services, access, "checks keys")
  Rel(services, errors, "throws AppError")
  Rel(services, mailer, "sendEmail")
  Rel(services, repos, "reads and writes rows")
  Rel(mailer, repos, "outboxRepo.insert")
  Rel(repos, dbCore, "getDb()")
  Rel(testHooks, dbCore, "reset all tables")
  Rel(testHooks, repos, "outboxRepo.list")
  Rel(dbCore, db, "better-sqlite3")
```

Sources: `docs/patterns.md` ("Layers"), the files named in each box.
