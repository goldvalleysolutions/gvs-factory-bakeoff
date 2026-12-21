# C4 level 2: Containers

Sources: `Dockerfile`, `docker-compose.yml`, `next.config.ts`, `lib/db/index.ts`.

```mermaid
C4Container
  title Potluck: containers

  Person(organizer, "Organizer")
  Person(guest, "Guest")

  System_Boundary(potluck, "Potluck (one Docker service: app)") {
    Container(browser, "Browser UI", "React 19 client components", "EventBoard, ManageEvent, CreateEventForm; claim keys in localStorage")
    Container(next, "Next.js server", "Next.js 16 App Router on Node 22, standalone output", "Server-rendered pages under app/ and JSON API under app/api/")
    ContainerDb(db, "SQLite database", "better-sqlite3, WAL mode", "events, slots, claims, outbox, schema_migrations at DATABASE_PATH on the potluck-data volume")
  }

  Rel(organizer, browser, "Uses")
  Rel(guest, browser, "Uses")
  Rel(browser, next, "Loads pages; calls /api/* through lib/api-client.ts", "HTTPS JSON")
  Rel(next, db, "Reads and writes synchronously; runs migrations on first use", "in-process")
```

Deployment: `docker compose up --build` runs a single `app` service on port 3000 with the `potluck-data` volume mounted at `/data`. There is no separate database server: SQLite runs in-process, so the app is one instance with no horizontal scaling.
