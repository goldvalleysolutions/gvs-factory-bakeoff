# C4 level 1: System context

Sources: `README.md`, `lib/mailer.ts`, `docker-compose.yml`.

```mermaid
C4Context
  title Potluck: system context

  Person(organizer, "Organizer", "Creates the event and manages slots with the private organizer link")
  Person(guest, "Guest", "Opens the public link and claims a slot")

  System(potluck, "Potluck", "Sign-up sheet for shared meals: events, slots, claims")

  System_Ext(mail, "Email delivery", "Not built yet: messages are only written to the outbox table")

  Rel(organizer, potluck, "Creates and edits events, adds and removes slots", "HTTPS, x-organizer-key")
  Rel(guest, potluck, "Views the event, claims and removes claims", "HTTPS, x-claim-key")
  Rel(potluck, mail, "Claim confirmation (future)", "outbox")
```

There are no other external systems: no auth provider, analytics, payment or third-party APIs.
