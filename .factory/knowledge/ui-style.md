# UI style and frontend rules

<!-- Visual rules (UI-) from the style guide and Figma, and frontend code rules (FE-). -->

Sources: UI-001 to UI-010 and the token table come from `docs/style-guide.md`; FE-001 to FE-006 come from `docs/patterns.md`. IDs are kept so comments in code (`FE-003` in `lib/api-client.ts`, `FE-005` in `lib/claim-keys.ts`, `UI-001` in `app/globals.css`) still match. No Figma file is configured.

Look: dark, warm backdrop with translucent dark panels and gold as the one accent (borrowed from goldvalleysolutions.com, per the style guide).

## Tokens

All defined in `:root` in `app/globals.css`.

| Token | Value | Use |
| --- | --- | --- |
| `--gold` | `#EDAA4B` | Primary buttons, pills, links, focus ring |
| `--gold-rgb` | `237 170 75` | For translucent gold: `rgb(var(--gold-rgb) / a)` (in CSS, not in the style guide) |
| `--gold-ink` | `#2A1A05` | Text on gold |
| `--text` / `--text-muted` / `--text-faint` | white at 100 / 70 / 50% | Body, secondary, hints |
| `--panel-bg` | `rgb(10 10 12 / 0.55)` | Panels |
| `--panel-border` | `rgb(255 255 255 / 0.12)` | Panel and row borders |
| `--control-bg` / `--control-border` | white at 6% / 20% | Inputs |
| `--ghost-border` | white at 40% | Ghost buttons |
| `--danger` | `#FF8A7A` | Destructive actions and errors |
| `--radius-panel` / `--radius-control` | 12px / 8px | Corners |
| `--space-1` ... `--space-6` | 4, 8, 12, 16, 24, 32px | Spacing |
| `--blur` | `blur(12px)` | Panel and nav backdrop |
| `--font` | Inter, then system sans | All text |

No type-scale (font-size) tokens exist; sizes are raw px in `globals.css` (see question on UI-003 scope).

## Visual rules

- **UI-001 (must)**: The page background is the layered dark gradient on `body`. Pages never set their own background. Example: `app/globals.css`. Source: style guide.
- **UI-002 (must)**: Content sits in `Panel` (`.panel`): `--panel-bg`, `--panel-border`, `--radius-panel`, `backdrop-filter: var(--blur)`. Example: `components/Panel.tsx`. Source: style guide.
- **UI-003 (must)**: Colors, radii, spacing and blur come from the tokens in `globals.css`. No raw hex, rgb or px values in components. Example: `components/Pill.tsx`. Source: style guide. Scope: UI-003 applies to components (`components/**`, `app/**/*.tsx`). `app/globals.css` is where tokens and classes are defined and may hold one-off raw values (today: px font sizes, `.nav` background, `.btn-danger` border, `select.control option`); prefer a token when one exists and do not add new raw colors there without a reason. Source of scope: assumption by the factory at initialize (product owner delegated Q9).
- **UI-004 (must)**: No inline `style` attributes. Add a class in `globals.css` instead. Example: `components/EventBoard.tsx` (uses `.flush`, `.muted`). Source: style guide; zero `style=` found in code.
- **UI-005 (must)**: Buttons use `Button` with one of three variants: `primary` (gold fill, one per form), `ghost` (secondary actions), `danger` (removing things). A link styled as a button uses `className="btn btn-primary"`. Example: `components/ClaimForm.tsx`. Source: style guide.
- **UI-006 (must)**: Form inputs use `Field` or `SelectField`, which pair a visible label with the control. Placeholders are examples, never the label. Example: `components/CreateEventForm.tsx`. Source: style guide.
- **UI-007 (should)**: Status counts ("1 of 2 claimed") use `Pill`; a full slot uses `done`. Example: `components/EventBoard.tsx`. Source: style guide.
- **UI-008 (should)**: Gold is for primary actions, pills and links only. Body text is `--text` or `--text-muted`. Example: `app/globals.css`. Source: style guide.
- **UI-009 (should)**: Copy is sentence case, friendly and short. Buttons say what happens ("Sign me up", "Add"). Errors say what to do next ("Try again."). Busy buttons show a gerund with an ellipsis ("Saving…", "Creating…"). Example: `components/ClaimForm.tsx`. Source: style guide; busy-label pattern from code (2 of 2 forms with a busy state).
- **UI-010 (must)**: Every interactive control shows the gold focus ring (`:focus-visible`). Example: `.btn:focus-visible, .control:focus-visible` in `app/globals.css`. Source: style guide.
- **UI-011 (should)**: Layout uses the existing utility classes (`.row`, `.stack`, `.slot-row`, `.muted`, `.faint`, `.error-text`, `.notice`) before adding new ones. Example: `components/ManageEvent.tsx`. Source: code.
- **UI-012 (should)**: Text in `.slot-row` that holds user input (slot labels, "Name: Dish" claims) can wrap anywhere: wrap it in `.claim-text` / `.slot-label` (`overflow-wrap: anywhere` with `min-width: 0` on the first column), and keep buttons beside it at `flex-shrink: 0`. `.slot-row` is shared by the guest and organizer pages, so a change to it is checked on both at 360px and 1280px. Example: `components/ManageEvent.tsx`, `components/EventBoard.tsx`. Source: chat-organizer-remove-claim (test E12, R6).

## Frontend code rules

- **FE-001 (should)**: Pages under `app/` are server components that load data through services and pass it to one client component (`initial` prop). Dynamic pages set `export const dynamic = "force-dynamic"`. Example: `app/e/[id]/page.tsx`. Source: `docs/patterns.md`.
- **FE-002 (must)**: Client components start with `"use client"` and live in `components/`. Presentational components without state (`Button`, `Panel`, `Pill`, `Field`) omit it. Example: `components/ClaimForm.tsx`. Source: `docs/patterns.md`.
- **FE-003 (must)**: Client code calls the API only through `api` in `lib/api-client.ts`, never `fetch` directly. New endpoints add a method and a response type there. Example: `components/ManageEvent.tsx`. Source: `docs/patterns.md`; only `fetch` in the codebase is inside `lib/api-client.ts`.
- **FE-004 (should)**: After a change, client components refresh from the API (`setView(await api.getEvent(id))`) rather than patching local state by hand. Example: `refresh` in `components/EventBoard.tsx`. Source: `docs/patterns.md`.
- **FE-005 (must)**: Claim keys are stored with `claimKeys` in `lib/claim-keys.ts` (localStorage); organizer keys come from the `?key=` link. Example: `components/ClaimForm.tsx`. Source: `docs/patterns.md`.
- **FE-006 (should)**: Errors from the API are shown with their `message` (`err instanceof ApiError ? err.message : "… Try again."`) in a `.error-text` paragraph; anything else shows a friendly fallback. Example: `components/CreateEventForm.tsx`. Source: `docs/patterns.md`. Note: `removeClaim` in `components/EventBoard.tsx` has no error handling.
- **FE-007 (should)**: Forms read values with `new FormData(e.currentTarget)` (uncontrolled inputs, `defaultValue` for edits), turn empty optional strings into `undefined`, and track `busy` / `error` with `useState`. Example: `components/ClaimForm.tsx`. Source: code (4 of 4 forms).
- **FE-008 (should)**: Client-side input limits (`required`, `maxLength`, `min`, `max`) mirror the Zod schema in `lib/validation.ts`. Example: `components/CreateEventForm.tsx`. Source: code.
- **FE-009 (should)**: Components are named exports in PascalCase files, props typed inline. Example: `components/Pill.tsx`. Source: code (9 of 9 components).
- **FE-010 (should)**: A button that starts an async write is disabled while the request is in flight, shows a busy label (gerund with an ellipsis, UI-009, e.g. "Removing…"), and repeat clicks are ignored, so a double click can't send the write twice or turn a success into an error. Example: `removeClaim` in `components/EventBoard.tsx`. Source: chat-remove-my-claim-error (review R-1).
