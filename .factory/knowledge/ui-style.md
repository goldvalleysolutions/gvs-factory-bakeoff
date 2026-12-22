# UI style and frontend rules

<!-- Visual rules (UI-) from the style guide and Figma, and frontend code rules (FE-). -->

Sources: UI-001 to UI-010 and the token table come from `docs/style-guide.md`; FE-001 to FE-006 come from `docs/patterns.md`. Those documents stay the human-facing source; the IDs and levels here match them. Later IDs are drawn from the code. No Figma file is configured.

## Tokens

Defined in `:root` of `app/globals.css`.

| Token | Value | Use |
| --- | --- | --- |
| `--gold` | `#edaa4b` | Primary buttons, pills, links, focus ring |
| `--gold-rgb` | `237 170 75` | Gold with alpha: `rgb(var(--gold-rgb) / 0.1)` (pills, notice, backdrop) |
| `--gold-ink` | `#2a1a05` | Text on gold |
| `--text` | `#ffffff` | Body text |
| `--text-muted` | `rgb(255 255 255 / 0.7)` | Secondary text, labels |
| `--text-faint` | `rgb(255 255 255 / 0.5)` | Hints, placeholders |
| `--panel-bg` | `rgb(10 10 12 / 0.55)` | Panels |
| `--panel-border` | `rgb(255 255 255 / 0.12)` | Panel and row borders |
| `--control-bg` | `rgb(255 255 255 / 0.06)` | Inputs |
| `--control-border` | `rgb(255 255 255 / 0.2)` | Inputs |
| `--ghost-border` | `rgb(255 255 255 / 0.4)` | Ghost buttons |
| `--danger` | `#ff8a7a` | Destructive actions and errors |
| `--radius-panel` | `12px` | Panel corners |
| `--radius-control` | `8px` | Control and button corners |
| `--space-1` … `--space-6` | `4, 8, 12, 16, 24, 32px` | Spacing |
| `--blur` | `blur(12px)` | `backdrop-filter` on panels and nav |
| `--font` | `"Inter", ui-sans-serif, system-ui, …` | All text |

## Visual rules (from docs/style-guide.md)

- **UI-001 (must)**: The page background is the layered dark gradient on `body`. Pages never set their own background. Example: `app/globals.css`.
- **UI-002 (must)**: Content sits in `Panel` (`.panel`): `--panel-bg`, `--panel-border`, `--radius-panel`, `backdrop-filter: var(--blur)`. Example: `components/Panel.tsx`.
- **UI-003 (must)**: Colors, radii, spacing and blur come from the tokens in `globals.css`. No raw hex, rgb or px values in components. Example: `components/Pill.tsx`.
- **UI-004 (must)**: No inline `style` attributes. Add a class in `globals.css` instead. (0 inline styles in `app/` and `components/`.) Example: `components/EventBoard.tsx`.
- **UI-005 (must)**: Buttons use `Button` with one of three variants: `primary` (gold fill, one per form), `ghost` (secondary actions), `danger` (removing things). Example: `components/ClaimForm.tsx`.
- **UI-006 (must)**: Form inputs use `Field` or `SelectField`, which pair a visible label with the control. Placeholders are examples, never the label. Example: `components/ManageEvent.tsx`.
- **UI-007 (should)**: Status counts ("1 of 2 claimed") use `Pill`; a full slot uses `done`. Example: `components/EventBoard.tsx`.
- **UI-008 (should)**: Gold is for primary actions, pills and links only. Body text is `--text` or `--text-muted`. Example: `app/globals.css`.
- **UI-009 (should)**: Copy is sentence case, friendly and short. Buttons say what happens ("Sign me up", "Add"). Errors say what to do next ("Try again."). Example: `components/CreateEventForm.tsx`.
- **UI-010 (must)**: Every interactive control shows the gold focus ring (`:focus-visible`). Example: `app/globals.css` (`.btn:focus-visible, .control:focus-visible`).

## Visual rules (from the code)

- **UI-011 (should)**: Each page opens with an `h1.hero-title` and a `p.hero-sub` line. (3/3 rendered views.) Example: `app/page.tsx`.
- **UI-012 (should)**: Layout and text use the shared utility classes in `globals.css`: `.row` (horizontal, wraps), `.stack` (vertical), `.muted`, `.faint`, `.flush`, `.notice`, `.error-text` for form-level errors. New layout needs get a class there. Example: `components/CreateEventForm.tsx`.
- **UI-013 (may)**: A navigation link that must look like a button uses `<a className="btn btn-<variant>">`, since `Button` renders a `<button>`. (1 use.) Example: `components/CreateEventForm.tsx`.

## Frontend code rules (from docs/patterns.md)

- **FE-001 (should)**: Pages under `app/` are server components that load data through services and pass it to one client component. Example: `app/e/[id]/page.tsx`.
- **FE-002 (must)**: Client components start with `"use client"` and live in `components/`. Example: `components/ClaimForm.tsx`.
- **FE-003 (must)**: Client code calls the API only through `api` in `lib/api-client.ts`, never `fetch` directly. (0 direct `fetch` calls in components.) Example: `components/ManageEvent.tsx`.
- **FE-004 (should)**: After a change, client components refresh from the API rather than patching local state by hand. Example: `components/EventBoard.tsx` (`refresh`).
- **FE-005 (must)**: Claim keys are stored with `claimKeys` in `lib/claim-keys.ts`; organizer keys come from the `?key=` link. Example: `components/ClaimForm.tsx`.
- **FE-006 (should)**: Errors from the API are shown with their `message`; anything else shows a friendly fallback. Example: `components/ClaimForm.tsx`. Known deviation: `removeClaim` in `components/EventBoard.tsx` has no `try/catch`, so a failed removal shows nothing.

## Frontend code rules (from the code)

- **FE-007 (must)**: Components are named exports, one PascalCase file per component in `components/`; presentational components (`Button`, `Field`, `Panel`, `Pill`) have no `"use client"`. (8/8.) Example: `components/Pill.tsx`.
- **FE-008 (should)**: Forms are uncontrolled: inputs carry `name`, and the submit handler reads `new FormData(e.currentTarget)` after `e.preventDefault()`. Optional text fields become `undefined` when empty (`String(form.get("x") || "") || undefined`). (5/5 forms.) Example: `components/ClaimForm.tsx`.
- **FE-009 (should)**: A submitting form disables its primary button and changes its label ("Saving…", "Creating…"). (2 of 4 submit handlers; the two in `ManageEvent` do not.) Example: `components/CreateEventForm.tsx`.
- **FE-010 (must)**: Browser-side API types (`EventView`, `Slot`, `Claim`, `EventInfo`) are declared in `lib/api-client.ts`; shared enums such as `CATEGORIES` are imported from `lib/validation.ts`, not redefined. Example: `components/ManageEvent.tsx`.
- **FE-011 (should)**: Pages that read the database export `dynamic = "force-dynamic"` and call `notFound()` when the record is missing (via `findEventView`). (2/2.) Example: `app/e/[id]/manage/page.tsx`.
- **FE-012 (should)**: Dates are shown with `formatWhen()` from `lib/format.ts`. Example: `components/EventBoard.tsx`.

## Observations (not rules)

- `app/globals.css` uses some raw px and color values outside `:root` (font sizes, `.page` bottom padding `64px`, `.slot-row` grid columns, `.btn-danger` border `rgb(255 138 122 / 0.5)`, `select.control option { color: #111 }`, `.nav` background). UI-003 covers components, and no font-size tokens exist, so these are not flagged.
