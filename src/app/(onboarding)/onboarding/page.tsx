import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";
import { nodesOfKind, toUiNode } from "@/lib/albion/specializations/catalog";
import { requireUser } from "@/lib/auth/session";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { InlineMessage } from "@/components/shared/inline-message";
import { accountExists, isOnboardingComplete } from "@/server/queries/onboarding";
import { getPreferences } from "@/server/queries/preferences";
import { getSpecializationLevels } from "@/server/queries/specializations";

export const metadata: Metadata = { title: "Welcome" };

export default async function OnboardingPage() {
  const user = await requireUser();
  // The sign-in cookie can outlive its account (deleted, or a development database that was reset).
  if (!(await accountExists(user.id))) {
    return (
      <div className="mx-auto max-w-lg space-y-3 pt-8">
        <InlineMessage tone="error" title="This account no longer exists">
          You are signed in, but the account behind this session was not found, so nothing can be saved. Sign out, then create the account again.
        </InlineMessage>
        <SignOutButton />
      </div>
    );
  }
  // Returning users never see the setup again.
  if (await isOnboardingComplete(user.id)) redirect("/dashboard");

  const [prefs, crafting, refining] = await Promise.all([
    getPreferences(user.id),
    getSpecializationLevels(user.id, "crafting"),
    getSpecializationLevels(user.id, "refining"),
  ]);

  return (
    <OnboardingFlow
      initialServer={prefs.server}
      crafting={{ nodes: nodesOfKind("crafting").map(toUiNode), saved: crafting }}
      refining={{ nodes: nodesOfKind("refining").map(toUiNode), saved: refining }}
    />
  );
}
