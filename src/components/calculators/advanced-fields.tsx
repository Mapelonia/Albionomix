"use client";

import { Field } from "@/components/shared/field";
import { NativeSelect } from "@/components/shared/native-select";
import { Input } from "@/components/ui/input";
import { ALBION_SERVERS, LIMITS, type AlbionServer } from "@/config/albion";
import { MARKET_LOCATIONS } from "@/config/market";
import type { AccountOverrides } from "@/lib/calculators/common";
import { MODE_LABELS, PRICING_MODES, type PricingMode } from "@/lib/market/pricing";

export type AccountDefaults = { salesTaxPercent: number; setupFeePercent: number; pricingMode: PricingMode };

type Initial = AccountOverrides & {
  server: AlbionServer;
  stationFee: number;
  availableFocus: number;
  customBonus: number;
  materialBasis: "sell" | "buy";
};

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</h4>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </div>
  );
}

/**
 * The settings behind "Advanced Settings". Every control belongs to the calculator form through the
 * `form` attribute, although the section sits outside it. None is required: a blank box uses the
 * account's saved value.
 */
export function AdvancedFields({
  formId,
  idPrefix,
  stationFeeLabel,
  initial,
  account,
  sellCity,
  onSellCity,
  saleMethod,
  onSaleMethod,
  cities = MARKET_LOCATIONS,
  children,
}: {
  formId: string;
  idPrefix: string;
  stationFeeLabel: string;
  initial: Initial;
  account: AccountDefaults;
  sellCity: string;
  onSellCity: (city: string) => void;
  saleMethod: string;
  onSaleMethod: (method: string) => void;
  /** Cities offered for selling. Defaults to every market location. */
  cities?: readonly string[];
  /** Extra controls for the "Selling" group, for example the quality sold. */
  children?: React.ReactNode;
}) {
  const id = (name: string) => `${idPrefix}-${name}`;
  const blackMarket = sellCity === "Black Market";
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Group title="Selling">
        <Field label="Server" htmlFor={id("server")} hint="Prices are never mixed between servers">
          <NativeSelect id={id("server")} name="server" form={formId} defaultValue={initial.server}>
            {ALBION_SERVERS.map((x) => (
              <option key={x.value} value={x.value}>
                {x.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Selling city" htmlFor={id("sell")} hint="Where you sell the result">
          <NativeSelect id={id("sell")} name="sellCity" form={formId} value={sellCity} onChange={(e) => onSellCity(e.target.value)}>
            {cities.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field
          label="How you sell"
          htmlFor={id("sale")}
          hint={blackMarket ? "The Black Market only has buy orders" : "A sell order pays sales tax and the setup fee"}
          className="sm:col-span-2"
        >
          <NativeSelect
            id={id("sale")}
            name="sale"
            form={formId}
            value={blackMarket ? "instant" : saleMethod}
            disabled={blackMarket}
            onChange={(e) => onSaleMethod(e.target.value)}
          >
            <option value="order">Sell order (lowest sell price)</option>
            <option value="instant">Instant sale (highest buy order)</option>
          </NativeSelect>
          {blackMarket && <input type="hidden" name="sale" form={formId} value="instant" />}
        </Field>
        {children}
      </Group>

      <Group title="Costs and taxes">
        <Field label={stationFeeLabel} htmlFor={id("fee")} hint="Silver per 100 nutrition. Blank uses your saved fee.">
          <Input id={id("fee")} name="fee" form={formId} type="number" min={0} max={LIMITS.stationFeeMax} step={1} defaultValue={initial.stationFee} className="font-mono" />
        </Field>
        <Field label="Material prices" htmlFor={id("basis")} hint="Which market price you pay">
          <NativeSelect id={id("basis")} name="basis" form={formId} defaultValue={initial.materialBasis}>
            <option value="sell">Buy now (lowest sell order)</option>
            <option value="buy">Buy order (highest buy order)</option>
          </NativeSelect>
        </Field>
        <Field label="Sales tax (%)" htmlFor={id("tax")} hint={`Blank uses your account setting (${account.salesTaxPercent}%)`}>
          <Input
            id={id("tax")}
            name="tax"
            form={formId}
            type="number"
            min={0}
            max={LIMITS.percentMax}
            step="0.01"
            defaultValue={initial.salesTax ?? ""}
            placeholder={String(account.salesTaxPercent)}
            className="font-mono"
          />
        </Field>
        <Field label="Setup fee (%)" htmlFor={id("setup")} hint={`Blank uses your account setting (${account.setupFeePercent}%)`}>
          <Input
            id={id("setup")}
            name="setup"
            form={formId}
            type="number"
            min={0}
            max={LIMITS.percentMax}
            step="0.01"
            defaultValue={initial.setupFee ?? ""}
            placeholder={String(account.setupFeePercent)}
            className="font-mono"
          />
        </Field>
      </Group>

      <Group title="Price source and modifiers">
        <Field
          label="Price source"
          htmlFor={id("pm")}
          hint={MODE_LABELS[initial.pricingMode ?? account.pricingMode].description}
          className="sm:col-span-2"
        >
          <NativeSelect id={id("pm")} name="pm" form={formId} defaultValue={initial.pricingMode ?? ""}>
            <option value="">Use my account setting ({MODE_LABELS[account.pricingMode].label})</option>
            {PRICING_MODES.map((m) => (
              <option key={m} value={m}>
                {MODE_LABELS[m].label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Available Focus Points" htmlFor={id("fp")} hint="Blank uses your saved Focus Points">
          <Input id={id("fp")} name="fp" form={formId} type="number" min={0} max={LIMITS.focusMax} step={1} defaultValue={initial.availableFocus} className="font-mono" />
        </Field>
        <Field label="Extra production bonus (%)" htmlFor={id("bonus")} hint="A daily or hideout bonus you know applies. Not verified by Albionomix.">
          <Input id={id("bonus")} name="bonus" form={formId} type="number" min={0} max={500} step="0.1" defaultValue={initial.customBonus} className="font-mono" />
        </Field>
      </Group>
    </div>
  );
}
