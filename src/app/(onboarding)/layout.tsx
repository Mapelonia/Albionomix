import { SignOutButton } from "@/components/auth/sign-out-button";
import { Logo } from "@/components/brand/logo";

/** Plain frame for the first-time setup: no sidebar, so nothing personalized is reachable yet. */
export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="flex h-12 items-center justify-between border-b border-border px-4 sm:px-6">
        <Logo href="/onboarding" />
        <SignOutButton />
      </header>
      <main className="mx-auto w-full max-w-5xl space-y-3 p-4 sm:p-6">{children}</main>
    </div>
  );
}
