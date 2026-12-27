import { SignOutButton } from "@/components/auth/sign-out-button";
import type { SessionUser } from "@/lib/auth/session";

/** Account name and sign out. Collapsed: an initial and an icon-only sign out button. */
export function UserCard({ user, collapsed = false }: { user: Pick<SessionUser, "name" | "email">; collapsed?: boolean }) {
  const label = user.name ?? user.email;
  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-2">
        <span
          title={label}
          aria-label={label}
          className="flex size-8 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary uppercase"
        >
          {label.charAt(0)}
        </span>
        <SignOutButton iconOnly />
      </div>
    );
  }
  return (
    <div className="space-y-2 rounded-md bg-sidebar-accent/40 p-2.5">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{user.name ?? "Account"}</p>
        <p className="truncate text-xs text-muted-foreground">{user.email}</p>
      </div>
      <SignOutButton className="w-full" />
    </div>
  );
}
