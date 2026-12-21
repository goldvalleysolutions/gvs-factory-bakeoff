# UI standards

Living standard for how Potluck looks and behaves in the browser. `gvs-plan`, `gvs-build` and `gvs-review` use it the same way as `docs/architecture-standards.md`. A new pattern, or a change to a rule here, needs the product owner's approval first and an entry in the change log at the end.

The factory's shared brand standard (`standards/brand-and-style.md`) applies on top of this file. Any deviation from it goes in the Exceptions section below.

## Approved shape

Plain CSS with design tokens in `app/globals.css`, plus a small set of shared components in `components/`. No Tailwind, CSS modules or component library.

The look borrows from goldvalleysolutions.com: a dark, warm backdrop with translucent dark panels and controls over it, and gold as the one accent.

Example screen: `components/EventBoard.tsx` (public event page) and `components/ClaimForm.tsx` (form inside a panel).

## Frontend structure

| ID | Rule | Status | Example |
| --- | --- | --- | --- |
| FE-001 | Pages under `app/` are server components that load data through services and pass it to one client component. | should | `app/e/[id]/page.tsx` |
| FE-002 | Client components start with `"use client"` and live in `components/`. | must | `components/ClaimForm.tsx` |
| FE-003 | Client code calls the API only through `api` in `lib/api-client.ts`, never `fetch` directly. | must | `lib/api-client.ts` |
| FE-004 | After a change, client components refresh from the API rather than patching local state by hand. | should | `components/EventBoard.tsx` |
| FE-005 | Claim keys are stored with `claimKeys` and waitlist keys with `waitlistKeys` (both in `lib/claim-keys.ts`); a promoted entry's key moves to `claimKeys`; organizer keys come from the `?key=` link. | must | `lib/claim-keys.ts` |
| FE-006 | Errors from the API are shown with their `message`; anything else shows a friendly fallback. | should | `components/ClaimForm.tsx` |

## Visual rules

| ID | Rule | Status |
| --- | --- | --- |
| UI-001 | The page background is the layered dark gradient on `body`. Pages never set their own background. | must |
| UI-002 | Content sits in `Panel` (`.panel`): `--panel-bg`, `--panel-border`, `--radius-panel`, `backdrop-filter: var(--blur)`. | must |
| UI-003 | Colors, radii, spacing and blur come from the tokens in `globals.css`. No raw hex, rgb or px values in components. | must |
| UI-004 | No inline `style` attributes. Add a class in `globals.css` instead. | must |
| UI-005 | Buttons use `Button` with one of three variants: `primary` (gold fill, one per form), `ghost` (secondary actions), `danger` (removing things). | must |
| UI-006 | Form inputs use `Field` or `SelectField`, which pair a visible label with the control. Placeholders are examples, never the label. | must |
| UI-007 | Status counts ("1 of 2 claimed") use `Pill`; a full slot uses `done`. | should |
| UI-008 | Gold is for primary actions, pills and links only. Body text is `--text` or `--text-muted`. | should |
| UI-009 | Copy is sentence case, friendly and short. Buttons say what happens ("Sign me up", "Add"). Errors say what to do next ("Try again."). | should |
| UI-010 | Every interactive control shows the gold focus ring (`:focus-visible`). | must |
| UI-011 | Gold tints use the gold token with opacity: 10% fill, 40% border (`rgb(var(--gold-rgb) / 0.1)`, `/ 0.4`). No other gold strengths. | must |

## Responsive layout

| ID | Rule | Status |
| --- | --- | --- |
| RS-001 | Every page works at 375px wide and up, with no horizontal scrolling at 375px. | must |
| RS-002 | The desktop layout stays as it is. Narrow-screen changes go in `@media (max-width: …)` blocks in `globals.css` that only apply below the desktop width. | must |
| RS-003 | Fixed-width grids and rows (for example `.slot-row`) stack or wrap on narrow screens. Long text such as links and dish names wraps or truncates instead of widening the page. | must |
| RS-004 | Touch targets on narrow screens are at least 40px tall. | should |

RS-001 is checked by the mobile Playwright project (see `docs/testing-standards.md`, TS-006).

## Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--gold` / `--gold-rgb` | `#EDAA4B` / `237 170 75` | Primary buttons, pills, links, focus ring, tints |
| `--gold-ink` | `#2A1A05` | Text on gold |
| `--text` / `--text-muted` / `--text-faint` | white at 100 / 70 / 50% | Body, secondary, hints |
| `--panel-bg` | `rgb(10 10 12 / 0.55)` | Panels |
| `--panel-border` | `rgb(255 255 255 / 0.12)` | Panel and row borders |
| `--control-bg` / `--control-border` | white at 6% / 20% | Inputs |
| `--ghost-border` | white at 40% | Ghost buttons |
| `--danger` | `#FF8A7A` | Destructive actions and errors |
| `--radius-panel` / `--radius-control` | 12px / 8px | Corners |
| `--space-1` … `--space-6` | 4, 8, 12, 16, 24, 32px | Spacing |
| `--blur` | `blur(12px)` | Panels, nav |
| `--font` | Inter, then system sans | All text |

## Exceptions

Deviations from this file or from the factory brand standard. An exception not listed here isn't approved.

| # | Exception | Where used | Why | Status | Date |
| --- | --- | --- | --- | --- | --- |
| P1 | `[PROPOSED]` Warm orange glow `rgb(255 120 60 / 0.14)` in the page backdrop, outside the one-gold rule | `body` background in `app/globals.css` | Warmth in the dark backdrop | Accepted by the product owner on 2026-12-21; logged as `[PROPOSED]` at their request. Don't reuse it anywhere else. | 2026-12-21 |

## Change log

| Date | Change | Approved by |
| --- | --- | --- |
| 2026-12-21 | Baseline written by `gvs-init`. FE-001 to FE-006 moved from `docs/patterns.md` and UI-001 to UI-010 plus tokens from `docs/style-guide.md`, unchanged. Added UI-011 (factory tint rule), RS-001 to RS-004 (375px phone support, product owner's answer) and exception P1. Assumption noted: plain CSS tokens stay; no Tailwind. | Product owner |
| 2026-12-21 | FE-005 adds `waitlistKeys` next to `claimKeys` (brief `docs/briefs/2026-12-21-waitlist.md`). | Product owner |
