# Potluck UI standards

The approved look, components and copy for Potluck. `gvs-plan`, `gvs-build` and `gvs-review` use this file. A new component shape, token or visual pattern needs the human's approval first, then a dated entry in the change log below.

The look borrows from goldvalleysolutions.com: a dark, warm backdrop with translucent dark panels and controls over it, and brand gold `#EDAA4B` as the one accent. The shared factory standard `standards/brand-and-style.md` applies; this file records how Potluck applies it and the exceptions it has. Rule IDs UI-001…010 are carried over from the old `docs/style-guide.md` unchanged.

## Approved shapes

| Need | Approved shape | Example |
| --- | --- | --- |
| Content block | `Panel` (optional `title`) | `components/Panel.tsx` |
| Button | `Button` with `variant` `primary`, `ghost` or `danger` | `components/Button.tsx` |
| Text input / select | `Field` / `SelectField` (visible label, `error` prop) | `components/Field.tsx` |
| Count or status | `Pill` (`done` when full) | `components/Pill.tsx` |
| Form | `<form aria-label=…>` with `Field`s, one `primary` `Button`, `error-text` paragraph, busy label on submit | `components/ClaimForm.tsx` |
| Shareable link | `CopyLink` | `components/CopyLink.tsx` |
| New style | A class in `app/globals.css` that uses tokens | `.notice`, `.pill` in `app/globals.css` |
| Confirm removing someone else's data | `window.confirm("Remove Ana's claim? Their spot opens up again.")` before the API call. Cancel sends nothing. Only for an organizer removing a guest's claim; slot **Remove** has no confirmation | `components/ManageEvent.tsx` |

A new reusable component lives in `components/`, is small, takes typed props, and composes the classes above. Don't add a UI library or icon set without a standards change.

## Rules

| ID | Rule | Status |
| --- | --- | --- |
| UI-001 | The page background is the layered dark gradient on `body`. Pages never set their own background. | must |
| UI-002 | Content sits in `Panel` (`.panel`): `--panel-bg`, `--panel-border`, `--radius-panel`, `backdrop-filter: var(--blur)`. | must |
| UI-003 | Colors, radii, spacing and blur come from the tokens in `globals.css`. No raw hex, rgb or px values in components. Raw values appear only in `globals.css`, in token definitions or class rules. | must |
| UI-004 | No inline `style` attributes. Add a class in `globals.css` instead. | must |
| UI-005 | Buttons use `Button` with one of three variants: `primary` (gold fill, one per form), `ghost` (secondary actions), `danger` (removing things). | must |
| UI-006 | Form inputs use `Field` or `SelectField`, which pair a visible label with the control. Placeholders are examples, never the label. | must |
| UI-007 | Status counts ("1 of 2 claimed") use `Pill`; a full slot uses `done`. | should |
| UI-008 | Gold is for primary actions, pills and links only. Body text is `--text` or `--text-muted`. Gold tints use the token at 10% fill and 40% border only (brand standard). | should |
| UI-009 | Copy is sentence case, friendly and short. Buttons say what happens ("Sign me up", "Add"). Errors say what to do next ("Try again."). | should |
| UI-010 | Every interactive control shows the gold focus ring (`:focus-visible`). | must |
| UI-011 | Layouts work from a 390px-wide phone up to desktop with no horizontal scrolling. Guests mostly open the shared link on a phone. | must |
| UI-012 | Accessibility target is WCAG 2.2 AA: visible labels, keyboard reachable controls, focus ring, text contrast of at least 4.5:1, status changes announced (`aria-live` or moved focus) when content changes without a page load. Checked in review; there is no automated gate yet. | should |
| UI-013 | Playwright tests find elements by role and label (TS-002), so every control has an accessible name. `data-testid` is only for regions with no natural role. | must |

## Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--gold` (`--gold-rgb`) | `#EDAA4B` | Primary buttons, pills, links, focus ring, 10% / 40% tints |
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

## Brand differences (Potluck exceptions)

These differ from `standards/brand-and-style.md`. They are recorded here as assumptions made at init; they still need an entry in the brand standard's Exceptions log (Mike's approval) before they count as approved there.

| Difference | Brand standard | Potluck | Why |
| --- | --- | --- | --- |
| Label on gold buttons | White (E2, known ~2.0:1 contrast gap) | `--gold-ink` `#2A1A05` | Passes contrast; the app's existing look |
| Body text on dark | `#E2E8F0` / `#CBD5E1` | White at 100 / 70 / 50% | Existing token set; reads well on the dark gradient |

## Known deviations (pre-existing, to fix through a brief)

| Where | Rule | Problem |
| --- | --- | --- |
| `app/globals.css` `.slot-row` grid (`240px 1fr 170px`), no media queries | UI-011 | Slot rows don't reflow on a phone. |
| `components/EventBoard.tsx` remove claim | UI-009, FE-006 | A failed removal shows nothing. |

## Assumptions recorded at init (2026-12-21)

The human delegated these choices ("use your judgement and note the assumption"):

- This file is the authority; `docs/style-guide.md` now only points here.
- Plain CSS and tokens stay; no Tailwind.
- Potluck keeps its dark gold-ink button label and white body text as app-level exceptions (table above).
- Accessibility targets WCAG 2.2 AA through review (UI-012), with no axe gate yet. Adding one later is a standards change.
- Mobile layout (UI-011) is a must, because the main guest path is a shared link opened on a phone.

## Change log

| Date | Change | Approved by |
| --- | --- | --- |
| 2026-12-21 | Baseline from `gvs-init`: carried UI-001…010 and tokens from `docs/style-guide.md`; added approved shapes, UI-011…013, brand differences, known deviations. | Human (product owner), 2026-12-21 |
| 2026-12-21 | Approved shape: `window.confirm()` before an organizer removes someone else's claim. Brief `docs/briefs/2026-12-21-organizer-remove-claim.md`. | Human (product owner), 2026-12-21 (brief answer 1B; plan and UI standards addition approved) |
