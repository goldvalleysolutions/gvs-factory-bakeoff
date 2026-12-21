# C4 context

```mermaid
C4Context
  title Potluck: system context

  Person(organizer, "Organizer", "Creates a potluck, adds what's needed, holds the private organizer link")
  Person(guest, "Guest", "Opens the public link and signs up to bring a dish")

  System(potluck, "Potluck", "Sign-up sheet for shared meals (Next.js + SQLite)")
  System_Ext(mail, "Email provider", "Not connected yet: emails are written to the outbox table")

  Rel(organizer, potluck, "Creates event, edits details, adds/removes slots", "HTTPS, organizer key")
  Rel(guest, potluck, "Views sheet, claims a slot, removes own claim", "HTTPS, claim key")
  Rel(potluck, mail, "Claim confirmation (future)", "outbox")
  Rel(mail, guest, "Confirmation email (future)")
```
