import Link from "next/link";
import { cn } from "@/lib/utils";
import { siteConfig } from "@/config/site";

function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={cn("size-7 text-primary", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    >
      <path d="M16 2.5 28 8v9.5c0 6-5 10.5-12 12-7-1.5-12-6-12-12V8L16 2.5Z" />
      <path d="m10.5 21.5 5.5-12 5.5 12M12.4 17.5h7.2" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({
  className,
  href = "/",
  showWordmark = true,
}: {
  className?: string;
  href?: string;
  showWordmark?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-label={`${siteConfig.name} home`}
      className={cn("inline-flex min-h-10 items-center gap-2.5 rounded-md", className)}
    >
      <LogoMark />
      {showWordmark && (
        <span className="font-heading text-lg font-semibold tracking-[0.12em] text-foreground uppercase">
          {siteConfig.name}
        </span>
      )}
    </Link>
  );
}
