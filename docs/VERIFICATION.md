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

### Food, potions, mounts and animals
- **Station fee for food, potions and mounts.** The fee formula (ingredient item values x 0.1125 x fee / 100) is the equipment formula. The game data does not state one for consumables, so it is labeled an estimate in the results. The default fee is 0.
- **Unknown item values.** Alchemy extract (used by enchanted potions), several potions (Acid, Berserk, Hellfire, Gathering, Tornado, Lifeward, Cleansing, Calming) and grown mount animals of tier 5 and above have no item value in the game data. With a station fee of 0 the profit is still calculated and marked "Station fee not included". With a fee above 0 there is no result. The Focus Optimizer leaves these recipes out and counts them as unsupported.
- **Enchanted food and potions** are the base recipe plus one extra ingredient: Alchemy Extract for potions, Fish Sauce for food. `scripts/generate-production.mjs` checks this for every enchantable consumable and stops if a recipe breaks the rule.
- **Avalon food** (Avalon omelette, stew, sandwich) needs a quest token that is not traded. Those recipes are not included.
- **Tiers 1 and 2** of food and potions are not offered, as for equipment (free crafting up to tier 2).
- **Animal growth and feed.** A baby eats one nutrition unit every `secondspernutrition` seconds, so growing needs grow time / seconds per nutrition. Every plant feed item in the data gives 48 nutrition. Feed is rounded up to whole items for the whole batch.
- **Livestock products.** An adult eats its full stomach once per 22 hour cycle (checked by the generator) and makes 7 to 11 items. Albionomix uses the average. Pigs make nothing.
- **Offspring.** The data gives a chance per growth (0.6 to 0.93). Counting it is optional and values the young animal at its market price.
- **City yield bonus** (+0.1 for some animals in some cities): the data does not say how the game applies it. It is off by default and, when turned on, adds that fraction to the expected output.
- **Butchering.** The recipe gives back product, not resources. The expected meat is estimated as base amount / (1 - return rate). That estimate, and the use of the equipment station fee formula, are not confirmed. Butchering is not ranked in the Focus Optimizer.
- **Focus on animals is not calculated.** The data states the Focus cost of a pasture action and a bonus number, but not what it gives. The Animal Breeder specializations (`FARM_ANIMALS_*`) are stored and shown but change no calculation. Silver per Focus is shown for butchering only.
- **Not supported:** kennel animals (direwolf, giant stag, swamp dragon and other pets or mounts), animals that drop from creatures, crop and herb farming, and mount training. The game data lists some of them but not enough to model them.

## Automated checks

- `npm test`: constants, return rate, Focus cost, security helpers, migrations and rate-limit SQL (PGlite).
- `npm run test:e2e`: sign-in flow and page loading against a local database.
- `npm run verify:data`: committed constants against the current dump.
