"use client";

import { Button } from "@/components/ui/button";

/** Submit button that asks for confirmation first. Place it inside a form with a server action. */
export function ConfirmSubmitButton({
  message,
  children,
  variant = "outline",
  size = "default",
  ...props
}: {
  message: string;
  children: React.ReactNode;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
} & Omit<React.ComponentProps<"button">, "type" | "onClick">) {
  return (
    <Button
      type="submit"
      variant={variant}
      size={size}
      onClick={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
      {...(props as object)}
    >
      {children}
    </Button>
  );
}
