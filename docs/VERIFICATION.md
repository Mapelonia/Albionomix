# Calculation verification status

Calculations are estimates. This page says what was checked against what. "Game data" means the Albion Online client data published at ao-data/ao-bin-dumps. Nothing here was tested against in-game results of an actual account.

## A. Values read from game data (checked by `npm run verify:data` and `tests/calculate.test.ts`)

| Value | Used | Source in `gamedata.json` |
| --- | --- | --- |
| Item value to nutrition factor | 0.1125 | `ItemValueToNutrition` |
| Focus production bonus | 59 points | `ActionFocus.CraftingEfficiency` bonus 0.59 |
| Focus cost reduction constant | 1.00695555005672 (= 2^(1/100)) | `ActionFocus costreductionconstant` |
| Free crafting up to tier | 2 (so calculators start at tier 3) | `FreeCrafting maxTier` |
| Market setup fee | 2.5% | `MarketPlace` `setupfee` |
| Market sales tax, no Premium | 8% | `MarketPlace` `transactiontax` |

Recipes, ingredient quantities, item values, base Focus costs, non-returnable ingredients, city category bonuses, and Destiny Board node bonuses are generated from the same dumps (`npm run data:*`). The generated files are committed. The code does not check them against a newer dump automatically. Regenerate and review the diff after a patch.

## B. Formulas from official sources

- Return rate = bonus / (100 + bonus). Test cases: bonus 18, 33, 58, 77, 92, 117 give 15.254%, 24.812%, 36.709%, 43.503%, 47.917%, 53.917%. These are arithmetic checks of the formula and match the rates players commonly cite (15.3, 24.8, 36.7, 43.5, 47.9, 53.9).
- Station fee = item value x 0.1125 x items x fee per 100 nutrition / 100 (developer post).
- Focus cost halves per 10,000 efficiency points. The constant is from the game data (section A). The worked 100 Broadsword example from the Albion Free Market guide (1,259.53 / 439.18 / 149.99 / 121.83 Focus from a 1,286 base) was reproduced during development. That is a community guide, not an official figure.

## C. Community sources

- City crafting bonus 15% per category and refining bonus 40% for a city's own resource, and the 18% base city bonus. Read from the game data `craftingmodifiers` where present. Compare with in-game before relying on them after a patch.

## D. Not verified

- Premium sales tax (4%). It is not in the dump. The app uses the tax the user enters in settings.
- Whether Focus is rounded per craft or per batch, and how. The calculator uses the unrounded cost per craft.
- Resource return is an expectation (rate x quantity). The game rolls it randomly, so single results vary.
- Item quality distribution. The user picks a quality, and prices for that quality are used.
- Recipes with alternatives (favor tokens) use the standard recipe. Items without an item value in the game data have no station fee and are excluded or flagged.
- Market prices. They are player-uploaded and cached, possibly old. The app shows the observed time and never calls them real-time.
- No comparison was made against live in-game crafting windows. A player should check one craft in game before trusting a ranking.

## Automated checks

- `npm test`: constants, return rate, Focus cost, security helpers, migrations and rate-limit SQL (PGlite).
- `npm run test:e2e`: sign-in flow and page loading against a local database.
- `npm run verify:data`: committed constants against the current dump.
