# C4 containers

```mermaid
C4Container
  title Potluck: containers

  Person(organizer, "Organizer")
  Person(guest, "Guest")

  System_Boundary(potluck, "Potluck (one Docker container, user node)") {
    Container(browser, "Browser UI", "React 19 client components", "EventBoard, ManageEvent, CreateEventForm, ClaimForm. Calls the API through lib/api-client.ts. Keeps claim keys in localStorage.")
    Container(server, "Next.js server", "Next.js 16 App Router, Node 22", "Server-rendered pages (app/**/page.tsx) and JSON API (app/api/**/route.ts). Runs migrations on first DB use.")
    ContainerDb(db, "SQLite database", "better-sqlite3, WAL, file at DATABASE_PATH", "Tables: events, slots, claims, outbox, schema_migrations. On the potluck-data volume at /data.")
  }

  Rel(organizer, browser, "Uses", "organizer link /e/:id/manage?key=")
  Rel(guest, browser, "Uses", "public link /e/:id")
  Rel(browser, server, "JSON API calls", "fetch, x-organizer-key / x-claim-key headers")
  Rel(server, browser, "Server-rendered pages with initial EventView")
  Rel(server, db, "Reads and writes", "synchronous SQL, bound parameters")
```

Sources: `Dockerfile`, `docker-compose.yml`, `lib/db/index.ts`, `next.config.ts`.
