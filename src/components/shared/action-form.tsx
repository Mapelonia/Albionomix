"use client";

import { createContext, startTransition, useActionState, useContext } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { idleState, type ActionState } from "@/lib/action-state";
import { cn } from "@/lib/utils";

type FormContextValue = { state: ActionState; pending: boolean };
const FormContext = createContext<FormContextValue>({ state: idleState, pending: false });

/**
 * Form bound to a server action. Submission is intercepted so React does not reset
 * the inputs after a failed validation; the user keeps what they typed.
 * Child components read the result through FormMessage, FieldError and SubmitButton.
 */
export function ActionForm({
  action,
  className,
  children,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  className?: string;
  children: React.ReactNode;
}) {
  const [state, dispatch, pending] = useActionState(action, idleState);
  return (
    <FormContext.Provider value={{ state, pending }}>
      <form
        className={className}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          startTransition(() => dispatch(formData));
        }}
      >
        {children}
      </form>
    </FormContext.Provider>
  );
}

export function FormMessage({ className }: { className?: string }) {
  const { state } = useContext(FormContext);
  if (state.status === "idle" || !state.message) return null;
  return (
    <p
      role={state.status === "error" ? "alert" : "status"}
      className={cn(
        "text-sm",
        state.status === "error" ? "text-destructive" : "text-success",
        className,
      )}
    >
      {state.message}
    </p>
  );
}

/** Shows the first validation error for a field. Pair with `aria-describedby` on the input if needed. */
export function FieldError({ name }: { name: string }) {
  const { state } = useContext(FormContext);
  const message = state.fieldErrors?.[name]?.[0];
  if (!message) return null;
  return (
    <p id={`${name}-error`} className="text-xs text-destructive">
      {message}
    </p>
  );
}

export function SubmitButton({
  children,
  className,
  disabled = false,
}: {
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  const { pending } = useContext(FormContext);
  return (
    <Button type="submit" disabled={pending || disabled} className={className}>
      {pending && <Loader2 className="animate-spin" data-icon="inline-start" />}
      {children}
    </Button>
  );
}
