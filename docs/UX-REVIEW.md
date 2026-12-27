# Interface review

What was checked, what was found, what was changed, and what was not tested. Automated checks live in `tests/e2e/audit.spec.ts` and `tests/e2e/journeys.spec.ts`. Run them with `npm run dev:db` in one terminal and `npm run test:e2e` in another.

## Shared building blocks

One set of pieces is used on every page, so spacing, buttons and messages look the same everywhere.

| Piece | Where | Notes |
| --- | --- | --- |
| Page title and description | `shared/page-header` | Cinzel for titles only, Geist for everything else |
| Cards | `ui/card` | 14px padding, 12px gaps between cards, one shadow and ring |
| Buttons | `ui/button`, `shared/link-button` | Links that act as buttons use `LinkButton`, so they share heights and focus rings. Sizes grow on phones (40px for normal and small buttons, 36px for extra small) |
| Messages | `shared/inline-message`, `ActionForm` messages | Errors use `role="alert"`; color is never the only signal |
| Empty states | `shared/empty-state` | Says why a list is empty and what to do |
| Loading | `(app)/loading.tsx`, dashboard skeleton | Announced once to screen readers |
| Errors | `(app)/error.tsx`, calculator error panels | "Try again" and a note that saved data is unchanged |
| Closed sections | `calculators/disclosure` | Native `details`, so they work with a keyboard and screen readers |

## Checks that run automatically

- **No sideways scrolling** on every page at 390, 820 and 1440 px.
- **Tap targets**: every button, link, field and tab on phones is at least 32px tall and 24px wide, apart from links inside a sentence and switches or radio cards that are tapped through their label.
- **Accessibility (axe, WCAG 2.0 to 2.2 level A and AA)** on the dashboard, both calculators with results, the Focus Optimizer with an opportunity, Specializations, Market Prices and Settings, at phone and desktop width, with every closed section opened. No violations of any impact level are allowed, which includes color contrast.
- **Keyboard**: the first Tab stop is the skip link, it moves focus to the main content, and the next 14 Tab stops each show a focus ring.

## Findings and fixes

| Finding | Fix |
| --- | --- |
| Dashboard cards had a link name that differed from their visible text (WCAG 2.5.3) | The visible text is the name |
| Wide tables scrolled sideways but could not be reached with a keyboard | A table that overflows becomes focusable |
| Many controls were 25 to 28px tall on phones | Button, tab, icon button and link sizes raised, bigger again on phones |
| 10px text in badges and counters | 12px |
| Several links hand-styled as buttons, each a little different | One `LinkButton` |
| The Focus Optimizer was a ten-column table that scrolled sideways on phones | Cards with the three key numbers and an Open calculation button |
| The optimizer category filter had six broad groups | The same category hierarchy as the calculators, from Armor down to Robes |
| Quick actions on the dashboard were small links, and one was clipped on phones | Four large buttons that grow with their text |
| Dashboard showed an account card that repeated Settings | Replaced by a welcome line and headline cards |
| Closed section summaries were cut off on phones | They wrap under the title |
| The unsaved-changes guard missed Sign out (found in Phase 5) | It now guards every form that is not a GET form |

## The ten journeys

| Journey | Covered by |
| --- | --- |
| 1 New user registration and onboarding | `onboarding.spec.ts` (welcome screen, gating, going back, Save & Continue) |
| 2 Updating crafting specializations | `specializations.spec.ts`, `onboarding.spec.ts` (levels change the calculator's Focus) |
| 3 Updating refining specializations | `specializations.spec.ts` |
| 4 Selecting an item through categories | `equipment-picker.spec.ts` |
| 5 Searching directly for an item | `equipment-picker.spec.ts`, `journeys.spec.ts` (keyboard only) |
| 6 Calculating crafting profit | `calculators.spec.ts` |
| 7 Calculating refining profit | `calculators.spec.ts` |
| 8 Editing manual market prices | `journeys.spec.ts` (Market Prices page), `calculators.spec.ts` (inside the calculator) |
| 9 Comparing Focus opportunities | `journeys.spec.ts` (dashboard card, optimizer filters, Open calculation) |
| 10 Returning to a saved calculator selection | `calculators.spec.ts` |

## Not tested

- No screen reader (NVDA, JAWS, VoiceOver) was run. The structure is checked by axe, and labels, roles and live regions were written for screen readers, but that is not the same as listening to it.
- No real phone or tablet. Phones and tablets are simulated by window size in Chromium, so touch behavior and the on-screen keyboard were not exercised. Other browsers were not run.
- Contrast was checked by axe on the pages and states listed above. States that appear only in unusual conditions (for example a stale price warning) may not have been on screen.
- The browser back button is not guarded against losing unsaved specialization changes.
- Market data from the live API was not used in these tests. They use manual prices.
