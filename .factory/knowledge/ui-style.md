# UI style and frontend rules

<!-- Visual rules (UI-) from the style guide and Figma, and frontend code rules (FE-). -->

Sources: `docs/style-guide.md` (UI-001 to UI-010 and the token table, IDs unchanged), `docs/patterns.md` (FE-001 to FE-006, IDs unchanged), `app/globals.css`. No Figma file is configured. Rules after those come from the code.

The look borrows from goldvalleysolutions.com: a dark, warm backdrop with translucent dark panels and controls over it, and gold as the only accent.

## Tokens

All tokens are defined in `app/globals.css` `:root`.

| Token | Value | Use |
| --- | --- | --- |
| `--gold` | `#EDAA4B` | Primary buttons, pills, links, focus ring |
| `--gold-rgb` | `237 170 75` | Gold at an alpha: `rgb(var(--gold-rgb) / 0.1)` |
| `--gold-ink` | `#2A1A05` | Text on gold |
| `--text` | `#ffffff` | Body text |
| `--text-muted` | `rgb(255 255 255 / 0.7)` | Secondary text, labels |
| `--text-faint` | `rgb(255 255 255 / 0.5)` | Hints, placeholders |
| `--panel-bg` | `rgb(10 10 12 / 0.55)` | Panels |
| `--panel-border` | `rgb(255 255 255 / 0.12)` | Panel and row borders |
| `--control-bg` | `rgb(255 255 255 / 0.06)` | Inputs |
| `--control-border` | `rgb(255 255 255 / 0.2)` | Inputs |
| `--ghost-border` | `rgb(255 255 255 / 0.4)` | Ghost buttons |
| `--danger` | `#FF8A7A` | Destructive actions and errors |
| `--radius-panel` | `12px` | Panel corners |
| `--radius-control` | `8px` | Control and button corners |
| `--space-1` … `--space-6` | `4, 8, 12, 16, 24, 32px` | Spacing |
| `--blur` | `blur(12px)` | Panel and nav backdrop |
| `--font` | `"Inter", ui-sans-serif, system-ui, …` | All text |

Shared classes in `globals.css`: `.page`, `.nav`, `.panel`, `.panel-title`, `.hero-title`, `.hero-sub`, `.muted`, `.faint`, `.btn` + `.btn-primary|ghost|danger`, `.field`, `.field-label`, `.field-error`, `.control`, `.pill`, `.pill-done`, `.row`, `.stack`, `.category-title`, `.slot-row`, `.slot-label`, `.claim-list`, `.link-box`, `.notice`, `.error-text`, `.flush`.

## Visual rules (source: `docs/style-guide.md`)

- **UI-001 (must)**: The page background is the layered dark gradient on `body`. Pages never set their own background. Example: `app/globals.css` (`body`).
- **UI-002 (must)**: Content sits in `Panel` (`.panel`), which uses `--panel-bg`, `--panel-border`, `--radius-panel` and `backdrop-filter: var(--blur)`. Example: `components/Panel.tsx`.
- **UI-003 (must)**: Colors, radii, spacing and blur come from the tokens in `globals.css`. No raw hex, rgb or px values in components. Example: `components/Pill.tsx` (classes only). (No component violates it.) `globals.css` is where tokens and base styles live, so its existing raw px font sizes and few raw colors are allowed there (assumption A6). New colors still go into tokens first.
- **UI-004 (must)**: No inline `style` attributes. Add a class in `globals.css` instead. Example: `app/e/[id]/page.tsx` → `components/EventBoard.tsx` (`.flush`). (No `style=` found.)
- **UI-005 (must)**: Buttons use `Button` with one of three variants: `primary` (gold fill, one per form), `ghost` (secondary actions) or `danger` (removing things). Example: `components/ClaimForm.tsx`.
- **UI-006 (must)**: Form inputs use `Field` or `SelectField`, which pair a visible label with the control. Placeholders are examples, never the label. Example: `components/CreateEventForm.tsx`.
- **UI-007 (should)**: Status counts ("1 of 2 claimed") use `Pill`, and a full slot uses `done`. Example: `components/EventBoard.tsx`.
- **UI-008 (should)**: Gold is for primary actions, pills and links only. Body text is `--text` or `--text-muted`. Example: `app/globals.css`.
- **UI-009 (should)**: Copy is sentence case, friendly and short. Buttons say what happens ("Sign me up", "Add"). Errors say what to do next ("Try again."). Example: `components/ClaimForm.tsx`.
- **UI-010 (must)**: Every interactive control shows the gold focus ring (`:focus-visible`). Example: `app/globals.css` (`.btn:focus-visible, .control:focus-visible`).

## Visual rules from the code

- **UI-011 (should)**: Layout uses the `.row` (horizontal, wrapping) and `.stack` (vertical) helpers for gaps between controls, not one-off margins. Example: `components/ClaimForm.tsx`.
- **UI-012 (should)**: An API error is shown in a `<p className="error-text">` above the form's buttons. Example: `components/CreateEventForm.tsx` (3 of 3 forms that show errors).
- **UI-013 (should)**: While a form submits, its primary button is `disabled` and its label changes to a present-progressive form with an ellipsis ("Saving…", "Creating…"). Example: `components/ClaimForm.tsx` (2 of 2 single-action forms. `ManageEvent` forms have no busy state).
- **UI-014 (should)**: Private or important information appears in a `.notice` (gold-tinted box). Example: `components/CreateEventForm.tsx` ("Keep the organizer link private").

## Frontend code rules (source: `docs/patterns.md`)

- **FE-001 (should)**: Pages under `app/` are server components that load data through services and pass it to one client component. Example: `app/e/[id]/page.tsx` → `EventBoard`.
- **FE-002 (must)**: Client components start with `"use client"` and live in `components/`. Example: `components/ManageEvent.tsx`.
- **FE-003 (must)**: Client code calls the API only through `api` in `lib/api-client.ts`, never `fetch` directly. Example: `components/ClaimForm.tsx`. (No direct `fetch` found in `components/` or `app/`.)
- **FE-004 (should)**: After a change, client components refresh from the API (`setView(await api.getEvent(id))`) rather than patching local state by hand. Example: `components/ManageEvent.tsx` (`run()` → `refresh()`).
- **FE-005 (must)**: Claim keys are stored with `claimKeys` in `lib/claim-keys.ts` (localStorage `potluck:claims`). Organizer keys come from the `?key=` link. A claim key also arrives through the guest's private link `/c/:claimId?key=`, and `ClaimEditor` saves it with `claimKeys.save`. Example: `components/EventBoard.tsx`, `app/e/[id]/manage/page.tsx`, `components/ClaimEditor.tsx`. Both `?key=` links are accepted exceptions to SEC-002.
- **FE-006 (should)**: An `ApiError` is shown with its `message`; any other error shows a friendly fallback ending in "Try again.". Example: `components/ClaimForm.tsx`. Deviation: `EventBoard.removeClaim` has no `catch` (1 of 4 API-calling handlers).

## Frontend code rules from the code

- **FE-007 (must)**: Pages that read the database export `const dynamic = "force-dynamic"` and call `notFound()` when the `find*` service returns `null`. Example: `app/e/[id]/manage/page.tsx` (2 of 2).
- **FE-008 (should)**: Forms are uncontrolled. Submit handlers call `e.preventDefault()` and read values with `new FormData(e.currentTarget)`. An empty optional field becomes `undefined` (`String(form.get(x) || "") || undefined`). Example: `components/CreateEventForm.tsx` (4 of 4 forms).
- **FE-009 (should)**: Presentational components (`Button`, `Field`, `SelectField`, `Panel`, `Pill`) have no `"use client"`, are named exports, and spread native HTML props through. Example: `components/Button.tsx`.
- **FE-010 (must)**: API response types used by the client (`EventView`, `Slot`, `Claim`, `EventInfo`) are declared in `lib/api-client.ts`, and each endpoint gets a method on `api`. Example: `lib/api-client.ts`.
- **FE-011 (should)**: Components import siblings relatively (`./Button`) and everything else through `@/`. Example: `components/ManageEvent.tsx`.
- **FE-012 (should)**: Event dates are displayed through `formatWhen()` in `lib/format.ts`. Example: `components/EventBoard.tsx`.
- **FE-014 (may)** (assumption A7): A navigation link may use the `.btn` classes (`<a className="btn btn-primary">`) to look like a button. Actions use the `Button` component.
- **FE-013 (should)**: Slot categories come from `CATEGORIES` in `lib/validation.ts`, the same list the API validates against. UI code never hard-codes them. Example: `components/ManageEvent.tsx`.
