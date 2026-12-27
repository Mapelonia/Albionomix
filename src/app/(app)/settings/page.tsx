import type { Metadata } from "next";
import { saveSettingsAction } from "@/actions/settings";
import { ActionForm, FormMessage, SubmitButton } from "@/components/shared/action-form";
import { Field } from "@/components/shared/field";
import { NativeSelect } from "@/components/shared/native-select";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ALBION_CITIES, ALBION_SERVERS, LIMITS } from "@/config/albion";
import { requireUser } from "@/lib/auth/session";
import { MODE_LABELS, PRICING_MODES } from "@/lib/market/pricing";
import { getPreferences } from "@/server/queries/preferences";

export const metadata: Metadata = { title: "Account Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const prefs = await getPreferences(user.id);

  return (
    <>
      <PageHeader
        title="Account Settings"
        description="Your profile, server, Focus, taxes and station fees. Calculators use these values."
      />

      <ActionForm action={saveSettingsAction} className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>
              Signed in as {user.email}.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Field label="Display name" htmlFor="displayName" name="displayName">
              <Input
                id="displayName"
                name="displayName"
                defaultValue={user.name ?? ""}
                maxLength={60}
                required
              />
            </Field>
            <Field label="In-game character" htmlFor="characterName" name="characterName">
              <Input
                id="characterName"
                name="characterName"
                defaultValue={prefs.characterName ?? ""}
                maxLength={40}
                placeholder="Character name"
              />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Game setup</CardTitle>
            <CardDescription>Where you play and craft.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Field label="Albion server" htmlFor="server" name="server">
              <NativeSelect id="server" name="server" defaultValue={prefs.server}>
                {ALBION_SERVERS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field
              label="Premium status"
              htmlFor="isPremium"
              name="isPremium"
              hint="Premium lowers the sales tax. Adjust the tax below if yours differs."
            >
              <NativeSelect id="isPremium" name="isPremium" defaultValue={String(prefs.isPremium)}>
                <option value="true">Premium</option>
                <option value="false">No premium</option>
              </NativeSelect>
            </Field>
            <Field label="Preferred crafting city" htmlFor="craftingCity" name="craftingCity">
              <NativeSelect id="craftingCity" name="craftingCity" defaultValue={prefs.craftingCity}>
                {ALBION_CITIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Preferred refining city" htmlFor="refiningCity" name="refiningCity">
              <NativeSelect id="refiningCity" name="refiningCity" defaultValue={prefs.refiningCity}>
                {ALBION_CITIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field
              label="Price source"
              htmlFor="pricingMode"
              name="pricingMode"
              hint="Which prices calculations use. You can also change this on the Market Prices page."
            >
              <NativeSelect id="pricingMode" name="pricingMode" defaultValue={prefs.pricingMode}>
                {PRICING_MODES.map((m) => (
                  <option key={m} value={m}>
                    {MODE_LABELS[m].label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field
              label="Available Focus Points"
              htmlFor="focusPoints"
              name="focusPoints"
              hint={`0 to ${LIMITS.focusMax.toLocaleString("en-US")}`}
            >
              <Input
                id="focusPoints"
                name="focusPoints"
                type="number"
                inputMode="numeric"
                min={0}
                max={LIMITS.focusMax}
                defaultValue={prefs.focusPoints}
                className="font-mono"
              />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Taxes and station fees</CardTitle>
            <CardDescription>Used when estimating profit.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Field label="Sales tax" htmlFor="salesTaxPercent" name="salesTaxPercent" hint="Percent">
              <Input
                id="salesTaxPercent"
                name="salesTaxPercent"
                type="number"
                inputMode="decimal"
                step="0.01"
                min={0}
                max={LIMITS.percentMax}
                defaultValue={prefs.salesTaxPercent}
                className="font-mono"
              />
            </Field>
            <Field label="Setup fee" htmlFor="setupFeePercent" name="setupFeePercent" hint="Percent, for sell orders">
              <Input
                id="setupFeePercent"
                name="setupFeePercent"
                type="number"
                inputMode="decimal"
                step="0.01"
                min={0}
                max={LIMITS.percentMax}
                defaultValue={prefs.setupFeePercent}
                className="font-mono"
              />
            </Field>
            <Field
              label="Crafting station fee"
              htmlFor="craftingStationFee"
              name="craftingStationFee"
              hint="Silver per 100 nutrition"
            >
              <Input
                id="craftingStationFee"
                name="craftingStationFee"
                type="number"
                inputMode="numeric"
                min={0}
                max={LIMITS.stationFeeMax}
                defaultValue={prefs.craftingStationFee}
                className="font-mono"
              />
            </Field>
            <Field
              label="Refining station fee"
              htmlFor="refiningStationFee"
              name="refiningStationFee"
              hint="Silver per 100 nutrition"
            >
              <Input
                id="refiningStationFee"
                name="refiningStationFee"
                type="number"
                inputMode="numeric"
                min={0}
                max={LIMITS.stationFeeMax}
                defaultValue={prefs.refiningStationFee}
                className="font-mono"
              />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Preferences</CardTitle>
            <CardDescription>Defaults applied across calculators.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <Label htmlFor="prioritizeFocus">Prioritize Focus efficiency</Label>
                <p className="text-xs text-muted-foreground">
                  Sort opportunities by silver per Focus.
                </p>
              </div>
              <Switch id="prioritizeFocus" name="prioritizeFocus" defaultChecked={prefs.prioritizeFocus} />
            </div>
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <Label htmlFor="compactTables">Compact tables</Label>
                <p className="text-xs text-muted-foreground">Show more rows per screen.</p>
              </div>
              <Switch id="compactTables" name="compactTables" defaultChecked={prefs.compactTables} />
            </div>
          </CardContent>
        </Card>

        <div className="flex items-center gap-4">
          <SubmitButton>Save settings</SubmitButton>
          <FormMessage />
        </div>
      </ActionForm>
    </>
  );
}
