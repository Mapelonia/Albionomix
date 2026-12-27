import { LogOut } from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";

export function SignOutButton({ className, iconOnly = false }: { className?: string; iconOnly?: boolean }) {
  return (
    <form action={logoutAction}>
      {iconOnly ? (
        <Button type="submit" variant="ghost" size="icon" aria-label="Sign out" title="Sign out" className={className}>
          <LogOut />
        </Button>
      ) : (
        <Button type="submit" variant="outline" size="sm" className={className}>
          <LogOut data-icon="inline-start" />
          Sign out
        </Button>
      )}
    </form>
  );
}
