import { ManualPriceRow } from "@/components/calculators/manual-price-row";
import { PriceCell } from "@/components/market/price-cell";
import { describeItem } from "@/lib/albion/items";
import type { PriceType, ResolvedPrice } from "@/lib/market/pricing";

export type ManualPriceRowData = {
  itemId: string;
  role: "Material" | "Product";
  city: string;
  quality: number;
  priceType: PriceType;
  price: ResolvedPrice | null;
};

/**
 * Manual material prices and the manual selling price of the item last calculated, with the price
 * the calculation used. Shown inside Advanced Settings. It changes the prices of the market the
 * calculation reads, not the calculation itself.
 */
export function ManualPricesPanel({ server, rows, now }: { server: string; rows: ManualPriceRowData[] | null; now: number }) {
  return (
    <section aria-labelledby="manual-prices-title" className="space-y-2 border-t border-border pt-3">
      <h4 id="manual-prices-title" className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        Manual prices
      </h4>
      {rows === null ? (
        <p className="text-sm text-muted-foreground">
          Calculate an item first. Then its materials and the item you sell appear here, and you can enter your own prices for them.
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Your price replaces the market price for that city and order type on the {server} server. Leave a box empty to use the market
            price. With the price source set to Automatic, your prices are ignored.
          </p>
          <ul className="space-y-2">
            {rows.map((r) => (
              <ManualPriceRow
                key={`${r.role}-${r.itemId}`}
                server={server}
                itemId={r.itemId}
                name={describeItem(r.itemId).name}
                role={r.role}
                city={r.city}
                quality={r.quality}
                priceType={r.priceType}
                manualPrice={r.price?.manual?.price ?? null}
                current={r.price ? <PriceCell price={r.price} now={now} /> : <span className="text-xs text-muted-foreground">No price</span>}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
