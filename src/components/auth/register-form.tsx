import { registerAction } from "@/actions/auth";
import { ActionForm, FormMessage, SubmitButton } from "@/components/shared/action-form";
import { Field } from "@/components/shared/field";
import { Input } from "@/components/ui/input";

export function RegisterForm() {
  return (
    <ActionForm action={registerAction} className="space-y-4">
      <Field label="Display name" htmlFor="reg-name" name="name">
        <Input id="reg-name" name="name" autoComplete="nickname" maxLength={60} required />
      </Field>
      <Field label="Email" htmlFor="reg-email" name="email">
        <Input id="reg-email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field
        label="Password"
        htmlFor="reg-password"
        name="password"
        hint="At least 8 characters, with a letter and a number."
      >
        <Input
          id="reg-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
        />
      </Field>
      <Field label="Confirm password" htmlFor="reg-confirm" name="confirmPassword">
        <Input
          id="reg-confirm"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
        />
      </Field>
      <FormMessage />
      <SubmitButton className="w-full">Create account</SubmitButton>
    </ActionForm>
  );
}
