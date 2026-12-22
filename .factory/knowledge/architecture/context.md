# C4 context

```mermaid
C4Context
  title Potluck: system context

  Person(organizer, "Organizer", "Creates an event, adds slots, shares the public link. Holds the private organizer link.")
  Person(guest, "Guest", "Opens the public link and claims a slot with name, dish and optional email.")

  System(potluck, "Potluck", "Next.js app: sign-up sheet for shared meals. Stores events, slots, claims and outgoing email in SQLite.")

  System_Ext(mail, "Email provider", "Not connected yet. Messages are written to the outbox table only.")

  Rel(organizer, potluck, "Creates and manages event", "HTTPS, x-organizer-key")
  Rel(guest, potluck, "Views sheet, claims and removes own claim", "HTTPS, x-claim-key")
  Rel(potluck, mail, "Claim confirmation (future)", "outbox")
  Rel(mail, guest, "Confirmation email (future)")
```

Sources: `README.md` ("How it works", "API"), `lib/mailer.ts`.
