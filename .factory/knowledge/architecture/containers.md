# C4 containers

```mermaid
C4Container
  title Potluck: containers

  Person(organizer, "Organizer")
  Person(guest, "Guest")

  System_Boundary(potluck, "Potluck") {
    Container(browser, "Browser client", "React 19 client components", "CreateEventForm, ManageEvent, EventBoard, ClaimForm; calls the API via lib/api-client.ts; stores claim keys in localStorage")
    Container(server, "Next.js server", "Next.js 16 App Router on Node 22", "Server pages (/, /e/:id, /e/:id/manage) and JSON API (/api/*)")
    ContainerDb(db, "SQLite database", "better-sqlite3, WAL", "events, slots, claims, outbox, schema_migrations; file at DATABASE_PATH (/data volume in Docker)")
  }

  Rel(organizer, browser, "Uses")
  Rel(guest, browser, "Uses")
  Rel(browser, server, "Loads pages; JSON over HTTPS", "x-organizer-key / x-claim-key headers")
  Rel(server, db, "Reads and writes", "synchronous SQL, migrations at first connection")
```
