# Albionomix

**Master Albion's Economy.** Account-based crafting and refining profitability platform for Albion Online.

Accounts, settings, specializations and manual price overrides are stored in Neon PostgreSQL. Market prices come from the Albion Online Data Project and are cached, never real-time. Crafting, refining, Focus optimizer and dashboard results are estimates.

What is checked against game data and what is not is listed in [docs/VERIFICATION.md](docs/VERIFICATION.md). Read it before relying on a number. Deployment: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Security: [docs/SECURITY.md](docs/SECURITY.md).

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Neon **pooled** connection string. Used by the app at runtime. |
| `DATABASE_URL_UNPOOLED` | recommended | Neon **direct** connection string. `npm run db:migrate` prefers it. |
| `AUTH_SECRET` | yes | Signs session cookies. Generate with `npx auth secret`. Use a different value per environment. |
| `AUTH_URL` | no | Public URL. Vercel is detected automatically. |
| `NEON_HTTP_ENDPOINT` | local only | Points the database client at `npm run dev:db`. Never set in production. |

## Testing

| Command | What it runs |
| --- | --- |
| `npm test` | Vitest: constants against game data, return rates, Focus cost, security helpers, migrations on a PGlite database |
| `npm run dev:db` then `npm run test:e2e` | Playwright against the real app and a local PGlite database: redirects, register, sign out, wrong and right password, app pages load, sign-in lockout |
| `npm run test:e2e` also runs `audit.spec.ts` | No horizontal scrolling at phone, tablet and desktop widths, tap targets of at least 32px, no serious accessibility violations from axe (WCAG 2.2 AA), keyboard focus order and visible focus |
| `npm run verify:data` | Compares `src/data/albion-constants.json` with the current game data dump (needs network) |

## Setup

1. Create a project at [neon.tech](https://neon.tech) and copy the **pooled** connection string.
2. Copy the env template and fill it in:
   ```bash
   cp .env.example .env.local
   ```
   - `DATABASE_URL`: the Neon connection string.
   - `AUTH_SECRET`: a random secret. Generate one with `npx auth secret` or `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`.
3. Install, apply the migrations and start:
   ```bash
   npm install
   npm run db:migrate
   npm run dev
   ```
4. Open http://localhost:3000, create an account at `/register`.

On Vercel, set `DATABASE_URL` and `AUTH_SECRET` in Project Settings > Environment Variables, and run `npm run db:migrate` against the production database before the first deploy.

## Database

Schema: `src/db/schema.ts`. Migrations: `drizzle/` (committed).

| Script | Purpose |
| --- | --- |
| `npm run db:generate` | Create a new migration after editing the schema |
| `npm run db:migrate` | Apply pending migrations to `DATABASE_URL` |
| `npm run db:studio` | Browse data in Drizzle Studio |

Tables: `users`, `accounts`, `sessions`, `user_preferences`, `crafting_specializations`, `refining_specializations`, `market_price_overrides`. Every user-owned table references `users.id` with `ON DELETE CASCADE`, and range checks (Focus, taxes, levels, price) are enforced in the database as well as in the app.

## Interface review

Consistency, responsiveness, accessibility and the ten user journeys are written up in [docs/UX-REVIEW.md](docs/UX-REVIEW.md), including what was found, what was fixed and what was not tested.

## First-time setup

New accounts are sent to `/onboarding` before they can reach any personalized page. The check lives in the app layout (`src/app/(app)/layout.tsx`), so every page in the app is covered, whatever address was typed or whichever page a sign-in was heading to. Users who finished the setup are sent from `/onboarding` to the dashboard.

- **Status:** table `user_onboarding` (one row per user who finished, migration `0007`). The migration adds a row for every account that already exists, so only accounts created afterwards see the setup.
- **Steps:** welcome text with the note about changing specs later, then 1 Server (Americas, Asia, Europe), 2 Specializations (the same category browser, search and level cards as the Specializations page, with the "leave them at 0" reminder), 3 Finish (a summary and **Save & Continue**). The progress line reads Server > Specializations > Finish. Going back never loses what was entered, and nothing is stored before Save & Continue.
- **Save & Continue** (`completeOnboardingAction`): checks the server and every level against its game-data maximum, saves the levels that were entered (everything else stays at 0), saves the server to the account preferences, marks the setup done and opens the dashboard. Running it twice is harmless.
- **Afterwards:** levels are edited on the Specializations page. Saving there refreshes the dashboard, Focus Optimizer and both calculators, which work out Focus from the saved levels on every visit.

## Specializations

The Specialization Manager stores the levels a player has on the in-game Destiny Board.

- **Data source:** `src/data/albion-specializations.json` is generated from the Albion Online client data published at [ao-data/ao-bin-dumps](https://github.com/ao-data/ao-bin-dumps) (`achievements.json`, `items.json`, `localization.json`). It holds 344 nodes: 39 crafting masteries, 253 crafting specializations, 25 refining nodes (5 resources x tiers 4 to 8) and the potion and food crafting nodes. Ids, parents, maximum levels, unlock tiers and Focus bonuses are copied from the dump. Nothing is written by hand. Regenerate with `npm run data:specializations` after a game patch.
- **Maximum levels** are read per node (`maxLevel`) and used for validation. In the current data every crafting and refining node tops out at 100, but the code does not assume it.
- **Storage:** `crafting_specializations` and `refining_specializations` keep one row per levelled node (`user_id`, `node_id`, `level`). Level 0 is not stored.
- **Focus groundwork:** `src/lib/albion/specializations/focus.ts` adds up the Focus bonuses that apply to a craft or refine target from a user's saved levels. It returns raw game-data units, not a Focus cost.
- **Manager layout:** two tabs, Crafting and Refining, each showing its unsaved count. Crafting reuses the equipment categories of the calculators (Armor > Cloth > Robes, Weapons > Melee > Swords, Other Equipment) with the same cards and breadcrumbs, plus Consumables for the Alchemist and Chef lines. Each Destiny Board mastery is placed in one category by a fixed table in `src/lib/albion/specializations/tree.ts`, and its specializations follow it. A test checks that every node is in a category and no category is empty. Refining is Ore, Fiber, Hide, Wood and Stone, with one card per tier.
- **Cards:** item picture, name, saved level, a level box with plus and minus buttons, undo (back to the saved level), clear (0) and a status line: Saved, Unsaved change, Saving, an error, or Not set. Search covers every category, and the All / Levelled / Unsaved filter narrows what is shown. "Set all shown to" fills a whole category.
- **Saving:** only changed levels are sent, in one request, and either all are saved or none. Every level is checked on the server against its own maximum from the game data (all 344 nodes are 100 in the current data, read from the dump and not confirmed in game). The user id comes from the session, so one account cannot read or change another. Leaving the page with unsaved changes (closing the tab, using a link or Sign out) asks first. The browser back button cannot be intercepted.
- Item images come from the public Albion Online render service.
## Market prices

The Market Prices page shows prices from the [Albion Online Data Project](https://www.albion-online-data.com) (AODP). Players upload the orders they see in game, so the data is incomplete and can be old. Albionomix never estimates a price: where no order was seen it shows "No order seen".

- **Servers:** Americas (`west.albion-online-data.com`), Asia (`east.`) and Europe (`europe.`). The filter defaults to the server saved in Account Settings.
- **Prices:** lowest sell and highest buy per item, city and quality, each with the time the order was last observed (stale after 24 hours). The table also shows when Albionomix retrieved the row.
- **History:** daily average sell price for the last 30 days, opened from a table row. AODP history uses sell orders only.
- **Caching:** results are stored in `market_prices`, `market_price_history` and `market_history_fetches`. Prices are fetched only when you choose **Get latest prices**, and an item retrieved less than 5 minutes ago is not requested again.
- **API etiquette** (rules from the AODP docs: 100 requests/minute and 300 per 5 minutes per IP):
  - All items, cities and qualities for a refresh go in as few requests as fit under the 4096-character URL limit (at most 5 requests per refresh).
  - Requests send `Accept-Encoding: gzip, deflate, br`.
  - One refresh runs at a time per server, with at least 1 second between requests. The lock and the spacing live in the `market_api_state` table, so they hold across serverless instances.
  - HTTP 429 is never retried. The block lasts until the `RateLimit-Reset` time and is stored in the database, so every instance stops.
  - Network errors, timeouts and 5xx responses are retried twice. After two failures in a row, requests pause with an exponential backoff (30 seconds, doubling, up to 10 minutes).
- **Item catalog:** `src/data/albion-items.json` (583 item types) is generated from the game data dumps with `npm run data:items`. Item ids with enchantments follow the API format (`T4_MAIN_SWORD@2`, `T5_METALBAR_LEVEL2@2`).
## Hybrid pricing

Every user picks a price source (Market Prices page or Account Settings). It is saved to the account.

| Source | Effective price |
| --- | --- |
| Automatic | Market price from the Albion Online Data Project. Manual prices are ignored. |
| Manual | The user's own price. An item without one has no price. |
| Hybrid (default) | The user's price if set, otherwise the market price. |

- **Price types:** a *sell* price replaces the lowest sell order, a *buy* price replaces the highest buy order.
- **Identity:** each manual price is stored once per user, server, item id, city, quality and price type (`market_price_overrides`, unique key `market_price_overrides_identity_uq`). Saving the same identity edits the price.
- **Servers are never mixed:** every query for prices filters by server, and a manual price on one server is never used on another.
- **Privacy:** manual prices belong to one account. Every query filters by the signed-in user id.
- **Market updates cannot overwrite manual prices:** the API writes only to `market_prices`; manual prices live in a separate table.
- **Missing prices stay missing:** with no manual and no market price the effective price is empty, never 0.
- **Management:** add, edit (an empty box removes that price), reset one item to automatic, or reset everything on a server. The list shows the market price, manual price, effective price, source and timestamps, grouped as raw resources, refined resources, equipment and other items.
- **Calculations:** effective prices are never stored. `getEffectivePrices()` in `src/server/market/effective-prices.ts` reads the saved source, manual prices and cached market prices on every call, so anything built on it follows a changed price or price source on its next render. Saving a price or changing the source refreshes the market, calculator and dashboard pages. The spread column on the Market Prices page is computed this way. The calculators, optimizer and dashboard use it.
## Crafting profit calculator

Estimates the profit of crafting equipment. Every result is an estimate and is labeled that way.

- **Recipes:** `src/data/albion-recipes.json` is generated from the Albion Online game data with `npm run data:recipes`. It holds the standard recipe of 297 equipment items (tier 3 and up, enchantments .0 to .4): ingredients, quantities, base Focus cost, and which ingredients are never returned (artifacts, tokens and base items, from `maxreturnamount="0"`). Recipes with an alternative (favor tokens instead of an artifact) use the standard artifact recipe.
- **Resource return rate** = bonus / (100 + bonus), the official wiki formula. The bonus is the base city bonus (18) plus the city's crafting bonus for the item's category (15, from `craftingmodifiers`) plus Focus (59) plus an optional bonus you enter. This reproduces the in-game rates 15.3%, 24.8%, 43.5% and 47.9%. Returns apply only to returnable ingredients.
- **Focus cost** = base cost / C^(efficiency / 100), with C = 1.00695555005672 (`ActionFocus costreductionconstant` in the game data, equal to 2^(1/100)). This halves the cost per 10,000 efficiency points. Efficiency comes from your saved Destiny Board levels: for each node that gives the item a bonus, level x bonus per level x 100. Mastery, the item's own specialization and the shared bonuses of related specializations are all included, using the node bonuses and item lists from the game data. The 100 Broadsword example from the Albion Free Market guide (1,259.53 / 439.18 / 149.99 / 121.83 Focus) is reproduced exactly.
- **Station fee** = item value x 0.1125 x items x fee per 100 nutrition / 100 (official developer post). Item value is the sum of the ingredient values.
- **Prices** use the same price source as the Market Prices page (automatic, manual or hybrid), on the server you choose. Materials are priced in the crafting city, the product in the selling city. Missing prices are listed and no profit is shown. Nothing is guessed.
- **Focus plan:** Focus is spent on as many crafts as your Focus Points cover; the rest are crafted without it. "Extra profit from Focus" compares that plan with crafting everything without Focus, and "silver per Focus" divides it by the Focus used.
- **Not modelled:** quality of the crafted item (you choose the quality whose price is used), recrafting returned materials, journals, daily bonuses (use the extra bonus field), and recipes whose ingredients have no item value in the game data (some shapeshifter staffs, Satchel of Insight, fishing bait).
### Guided workflow, Advanced Settings and saved choices (both calculators)

- **Basic steps:** crafting is item (picker), tier / enchantment / quantity, crafting city, Focus on or off, Calculate. Refining is resource (Ore, Fiber, Hide, Wood, Stone), tier / enchantment, quantity, refining city, Focus, Calculate. Saved specialization levels are used automatically. Nothing else is needed to calculate: fees, taxes, selling city and price source start from the account's saved settings.
- **Advanced Settings** (closed by default): server, selling city and how you sell, quality sold (crafting), station fee, material price basis, sales tax and setup fee, price source (Automatic / Manual / Hybrid) for this calculation, available Focus Points, extra production bonus, and the manual price editor. Blank tax, fee or Focus boxes use the account values. These overrides apply to the calculation in the page address and are not written to the account.
- **Manual prices:** after a calculation, the editor lists its materials and the item sold. Saving a price stores a normal manual price (the same table as the Market Prices page, but only the one price type shown, never the other). An empty box removes it.
- **Results:** four summary cards (Estimated Net Profit, Additional Silver per Focus, Total Focus Required, Effective Material Cost), then closed sections for Material Breakdown, Resource Returns, Station Fees, Marketplace Taxes and Focus vs. No Focus. Gains and losses carry an arrow and a screen reader word as well as color. All numbers come from the existing calculation; this page only arranges them.
- **Remembered choices:** pressing Calculate saves the item or resource, tier, enchantment, quantity, city, Focus, selling city, sale method, material basis and price source in `calculator_selections` (one row per user and calculator, migration `0006`). Opening the calculator without an address restores it and shows the result. **Reset to defaults** deletes that row only. Fees, taxes, Focus Points, specialization levels and manual prices are never part of it.
- **Messages:** an invalid quantity or number is named with its allowed range and nothing is calculated (the page no longer falls back to a default silently). Missing prices list each item and link to Market Prices and to the manual price editor. A recipe missing for the chosen tier, a recipe without a Focus cost, an ingredient without an item value and a failed price request each have their own message. Prices are never invented. If the page itself fails, an error panel offers Try again.

### Equipment picker

The crafting calculator chooses its item with a visual picker (`src/components/equipment/`) instead of a dropdown.

- **Hierarchy** (`src/lib/crafting/equipment-tree.ts`): Crafting > Armor (Cloth: Cowls, Robes, Sandals; Leather: Hoods, Jackets, Shoes; Plate: Helmets, Armors, Boots), Weapons (Melee, Ranged, Magic, then weapon type) Food, Potions, Mounts and Other Equipment (Off-Hands, Bags and Capes, Gathering Equipment, Tools). Each item is placed from its game data shop category and subcategory. The game data has no Melee / Ranged / Magic grouping, so that level is a fixed mapping from weapon type (War Gloves count as melee, Shapeshifter Staffs as magic). A test checks that every calculator item sits in exactly one existing category and that no category is empty.
- **Cards and breadcrumbs:** category cards show an item picture and an item count. Item cards show the picture, name, tier and enchantment, drawn at the tier and enchantment chosen in the form. Every breadcrumb except the last goes back to that level.
- **Search:** partial, case-insensitive match on item name, category words and item id, name matches first, at most 48 shown. Choosing a result sets the breadcrumbs to the item's category.
- **Pictures:** loaded lazily from the Albion Online render service by item id (for example `T4_MAIN_SWORD@2`). A picture that fails to load is replaced by an icon. The picker uses the item list the page already has, so it makes no requests of its own.
- End-to-end tests give each browser its own address through the `x-forwarded-for` header (`tests/e2e/helpers.ts`), because registrations are limited to 10 per hour per address. That header is only trusted locally; on Vercel it is set by the platform.

## Food, potions and animal production

- **Food and potions** use the crafting calculator, Focus Optimizer and dashboard. The picker is Crafting > Food (Soups, Salads, Pies, Omelettes, Stews, Sandwiches, Roasts, Butter, Flour and Bread) and Crafting > Potions (one category per in-game potion type, plus Alcohol). Recipes are in `src/data/albion-production.json`, generated by `npm run data:production` from the same game data dumps. Enchanted versions add one extra ingredient. Caerleon gives a 15% food bonus and Brecilien 15% for potions. The cooking and alchemy Destiny Board nodes lower the Focus cost like the equipment ones.
- **Mount Preparation** is crafting a mount from a grown animal and leather. It is in the crafting calculator (Crafting > Mounts) and linked from the Animals page.
- **Animals** (`/animal-production`, sidebar "Animals", Production > Animals > ...): Mount Breeding, Livestock Raising, Animal Products and Butchering, with their own model in `src/lib/animals/`. It does not reuse the equipment crafting formulas. Growth time, feed, offspring chance, production cycles and yields come from the game data. Prices follow the same hybrid pricing as the other calculators, with manual prices and a "Get latest market prices" button. The last calculation is remembered (`calculator_selections`, kind `animals`).
- **Specializations:** the Animal Breeder nodes (`FARM_ANIMALS_*`) are added under Animal Breeding. They are stored like all other nodes but change no calculation yet (see `docs/VERIFICATION.md`). Accounts that finished setup earlier see a dismissible notice once ("New specializations are available! ..."), controlled by `user_onboarding.specs_version`. Saving crafting specializations also clears it. Onboarding lists the new nodes with the others.
- **Limits:** no Focus profit for pasture animals, butchering is estimated and not ranked, kennel animals and crops are not included. Details in `docs/VERIFICATION.md`.

## Refining profit calculator

Estimates the profit of refining raw resources into Metal Bars, Cloth, Leather, Planks and Stone Blocks (tier 3 to 8, enchantments where the game has them). Every result is an estimate and is labeled that way. It shares its profit model with the crafting calculator.

- **Recipes:** `src/data/albion-refining.json` is generated from the Albion Online game data with `npm run data:refining`. Each tier and enchantment is read from the game data as listed: for example T4 needs 2 raw resources and 1 refined T3 resource, T5 needs 3 and 1, T6 needs 4 and 1, and T7 and T8 need 5 and 1. At T4 the enchanted recipe uses the plain T3 resource; from T5 it uses the previous tier at the same enchantment. Stone Blocks have no enchanted versions. Where the game lists an alternative recipe (faction tokens), the standard one is used.
- **Resource return rate** = bonus / (100 + bonus). The bonus is the base city bonus (18) plus the city's refining bonus (40 for its own resource: Thetford ore, Lymhurst fiber, Bridgewatch stone, Martlock hide, Fort Sterling wood) plus Focus (59) plus an optional bonus you enter. This gives the in-game 15.3%, 36.7%, 43.5% and 53.9%. Every ingredient of a refining recipe is returnable, including the lower-tier refined resource.
- **Focus** uses your saved refining specializations. Each tier node adds 30 efficiency per level to every refined tier from 4 to 8 and 250 per level to its own tier, then Focus per unit = base / C^(efficiency / 100), as for crafting. Tiers 3 and below get no efficiency. Nodes of another resource do not count.
- **Station fee** = item value x 0.1125 x units x fee per 100 nutrition / 100.
- **Prices** follow the same price source as the Market Prices page (automatic, manual or hybrid) on the chosen server. Raw and additional materials are priced in the refining city, the product in the selling city. Missing prices are listed and no profit is shown.
- **Results:** raw material cost, additional material cost, expected returns, effective cost, station fees, revenue, sales tax and setup fee, net profit, profit per unit, Focus required, extra profit from Focus and extra silver per Focus. The Focus plan spends your Focus Points on as many units as they cover and refines the rest without Focus.
## Focus optimizer

The Focus Optimizer page ranks crafting and refining opportunities for the signed-in user. It uses only data Albionomix already holds: the user's saved specializations, cached market prices, manual prices, recipes, city bonuses, station fees and taxes from Account Settings. It makes no API calls while ranking.

- **Same engine as the calculators.** Each opportunity is run through `calculateCrafting`, the model behind both calculators. Extra profit from Focus = expected profit with Focus - expected profit without it. Silver per Focus = that extra profit / Focus consumed. A test checks that the optimizer's rows match the calculators' numbers exactly.
- **What one opportunity is.** The Focus budget is spent on one recipe: crafts = min(maximum crafts, Focus budget / Focus per craft), all with Focus. Items are priced at Normal quality. The selling city is the one with the best revenue after tax and fees, unless you pick one.
- **Ranking:** silver per Focus, total expected profit, profit per item, or Focus consumption (lowest first). Ties fall back to the other measures.
- **Filters:** crafting or refining, item category (the equipment categories of the calculators, from a whole category down to one item type, or a resource for refining), tier, enchantment, city and available Focus up front. Server, selling city, profitability, maximum crafts, oldest price, rank by, how you sell and material price basis are under More filters. Each opportunity is a card with the item picture, name, activity, estimated profit, Focus consumption, additional silver per Focus and an Open calculation button.
- **What is left out, and why it is counted:** missing required prices, prices older than the limit (24 hours by default), not enough Focus for one craft, no valid Focus cost, recipes that cannot be priced from the game data, and recipes where Focus makes no difference. The page shows each count. Manual prices count as fresh.
- **Price check marker:** a row whose revenue is more than four times its material cost is flagged. It stays listed because the cause is usually one odd market order, so you can judge it.
- **Performance:** one query reads the server's cached prices of one quality, plus the user's specializations and manual prices. Everything else runs in memory. A synthetic cache of 62,000 price rows and 38,500 combinations ranked in about half a second.
- **Filling gaps:** "Get missing market prices" asks the Albion Online Data Project for the missing or stale prices behind the current filters, using the same rate-limited fetcher as the Market Prices page (up to 150 items per press).

## Dashboard

The dashboard is personal: everything on it comes from the signed-in user's account and from the Focus optimizer, which in turn uses the crafting and refining calculation engine. The dashboard does not contain any profit, Focus or return formula of its own (`src/lib/dashboard/summary.ts` only picks and merges the optimizer's results).

- **Welcome and setup line:** "Welcome back, <first name>" with the server and the crafting and refining cities underneath.
- **Quick actions:** four large buttons that go straight to their page: Start Crafting, Start Refining, Find Best Focus Profit (the Focus Optimizer) and Update Specs. The calculators open on your last calculation.
- **Headline cards:** preferred server, available Focus, estimated silver per Focus (the best one), and the best crafting and best refining opportunity. The two best-opportunity cards open their calculation directly.
- **Top lists:** the five highest ranked crafting and refining opportunities, each opening the matching calculator prefilled. Search, tier, ranking and the oldest price allowed are in the page address.
- **Market information:** when the market service was last reached, when prices were last retrieved, the newest order seen in game, and warnings for missing prices (with a button to fetch them), stale prices and service problems.
- **States:** the account and quick actions render at once while the rankings stream in behind a loading skeleton. If the rankings fail, an error card replaces them and the rest of the page keeps working. Empty states say why a list is empty (no Focus saved, empty price cache, Focus too low, missing or old prices, nothing matches the search) and what to do.

## Authentication and security

- Auth.js v5 with the Credentials provider (email and password). Passwords are hashed with bcrypt (cost 12) and never logged or returned.
- Sessions are signed JWT cookies (14 days). Auth.js does not support database sessions with the Credentials provider, so the `sessions` and `accounts` tables are ready for an OAuth provider but unused today.
- `src/proxy.ts` redirects unauthenticated visitors away from the app routes. Pages and server actions check the session again with `requireUser()`.
- The user id used in every query comes from the session, never from form data. Queries filter by `user_id`, so one user cannot read or change another user's rows.
- All form input is validated with zod on the server (`src/lib/validation`).
- Login does not reveal whether an email exists, and takes similar time either way.
- Sign-in and registration are rate limited in the database, and market actions are limited per user. See [docs/SECURITY.md](docs/SECURITY.md).
- Not implemented: email verification, password reset.

## Design system

- **Theme:** dark only. Tokens are CSS variables in `src/app/globals.css`: warm charcoal surfaces, antique gold (`primary`, focus ring), ivory text, gray `muted-foreground`. Green (`text-success`, `.text-profit`) is for profit and fresh data, red (`text-destructive`, `.text-loss`) for loss and stale data. Cinzel is used for the logo and page titles only. Body text is Geist.
- **Spacing:** page padding 16 to 24px, card padding 14px, grid gaps 12px, field gaps 4px. Controls are 36px high on desktop and 40px below `sm`.
- **Shell:** `src/components/layout/app-shell.tsx`. Desktop (lg+) has a sidebar that collapses to icons (button in the top bar, or Ctrl+B / Cmd+B). The choice is stored in the `albionomix-sidebar` cookie. Below lg a drawer (`mobile-nav.tsx`) opens from the top bar. A skip link jumps to the main content.
- **Navigation:** `src/config/navigation.ts` defines the seven sections. The active page gets a gold marker and `aria-current="page"`. Collapsed items show a tooltip and keep an accessible name.
- **Shared components:** `src/components/ui` (shadcn: button, card, input, select, tabs, dialog, sheet, tooltip, table, badge) and `src/components/shared` (`PageHeader`, `Field`, `NativeSelect`, `EmptyState`, `InlineMessage`, `Spinner`, `PageLoading`, `Skeleton`). `src/app/(app)/loading.tsx` shows `PageLoading` while any app page loads.

## Structure

```
src/
  app/
    (marketing)/        Landing page (its preview uses labeled demonstration data)
    (auth)/             Sign in and register
    (app)/              Sidebar shell: dashboard, focus optimizer, calculators, specializations, market prices, settings
  components/           ui (shadcn), layout, dashboard, optimizer, calculators, crafting, refining, market, specializations, shared
  actions/              Server actions (auth, settings, specializations, prices, calculators, optimizer)
  server/               Database access scoped to a user id, market service, calculation runners
  lib/                  Pure logic: pricing, crafting model, optimizer engine, validation, Albion data helpers
  data/                 Generated game data (see the scripts below). Do not edit by hand.
  db/                   Drizzle client and schema
scripts/                Generators for the game data in src/data
drizzle/                Migrations
```

Generated data: `npm run data:specializations`, `data:items`, `data:recipes`, `data:refining`.

## Next steps

Ideas not built yet: per-quality crafting results, journals, saving favorite opportunities, email verification and password reset.
