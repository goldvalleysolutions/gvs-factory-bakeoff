# Potluck style guide

The look borrows from goldvalleysolutions.com: a dark, warm backdrop with translucent dark panels and controls over it, and gold as the one accent. Every value below is a token in `app/globals.css`.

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

## Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--gold` | `#EDAA4B` | Primary buttons, pills, links, focus ring |
| `--gold-ink` | `#2A1A05` | Text on gold |
| `--text` / `--text-muted` / `--text-faint` | white at 100 / 70 / 50% | Body, secondary, hints |
| `--panel-bg` | `rgb(10 10 12 / 0.55)` | Panels |
| `--panel-border` | `rgb(255 255 255 / 0.12)` | Panel and row borders |
| `--control-bg` / `--control-border` | white at 6% / 20% | Inputs |
| `--ghost-border` | white at 40% | Ghost buttons |
| `--danger` | `#FF8A7A` | Destructive actions and errors |
| `--radius-panel` / `--radius-control` | 12px / 8px | Corners |
| `--space-1` … `--space-6` | 4, 8, 12, 16, 24, 32px | Spacing |
| `--font` | Inter, then system sans | All text |
