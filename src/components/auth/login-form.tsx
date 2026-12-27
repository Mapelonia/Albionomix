import { loginAction } from "@/actions/auth";
import { ActionForm, FormMessage, SubmitButton } from "@/components/shared/action-form";
import { Field } from "@/components/shared/field";
import { Input } from "@/components/ui/input";

export function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  return (
    <ActionForm action={loginAction} className="space-y-4">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <Field label="Email" htmlFor="login-email" name="email">
        <Input id="login-email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Password" htmlFor="login-password" name="password">
        <Input
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </Field>
      <FormMessage />
      <SubmitButton className="w-full">Sign in</SubmitButton>
    </ActionForm>
  );
}
