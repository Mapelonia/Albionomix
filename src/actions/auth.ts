"use server";

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";
import { errorState, validationError, type ActionState } from "@/lib/action-state";
import { hashPassword } from "@/lib/auth/password";
import { logError } from "@/lib/log";
import { loginSchema, registerSchema, safeRedirectPath } from "@/lib/validation/auth";
import { formDataToObject } from "@/lib/validation/forms";
import { createUser } from "@/server/queries/users";
import { currentIp, loginLocked, lockedMessage, POLICY, withinLimit } from "@/server/security/limits";

const INVALID_LOGIN = "Invalid email or password.";

async function signInWithCredentials(email: string, password: string, redirectTo: string) {
  // On success signIn throws a redirect, which must propagate. Only auth failures are handled here.
  try {
    await signIn("credentials", { email, password, redirectTo });
  } catch (error) {
    if (error instanceof AuthError) return errorState(INVALID_LOGIN);
    throw error;
  }
  return null;
}

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const input = formDataToObject(formData);
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return errorState(INVALID_LOGIN);

  // Tell the user about a lockout. It is keyed by the typed email, whether or not an account
  // exists, so this reveals nothing about accounts. The same limit is enforced in authorize().
  if (await loginLocked(parsed.data.email)) return errorState(lockedMessage);

  const redirectTo = safeRedirectPath(input.callbackUrl);
  return (await signInWithCredentials(parsed.data.email, parsed.data.password, redirectTo)) ?? errorState(INVALID_LOGIN);
}

export async function registerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = registerSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return validationError(parsed.error);

  if (!(await withinLimit(`register:ip:${await currentIp()}`, POLICY.registerPerIp))) {
    return errorState("Too many accounts were created from your network. Try again later.");
  }

  const { name, email, password } = parsed.data;
  let user;
  try {
    user = await createUser({ name, email, passwordHash: await hashPassword(password) });
  } catch (error) {
    // The raw error contains the query and its parameters, including the password hash.
    logError("auth.register", error);
    return errorState("Could not create your account. Please try again.");
  }
  if (!user) {
    return errorState("Please fix the highlighted fields.", {
      email: ["An account with this email already exists"],
    });
  }

  return (
    (await signInWithCredentials(email, password, "/dashboard")) ??
    errorState("Account created. Please sign in.")
  );
}

export async function logoutAction() {
  await signOut({ redirectTo: "/" });
}
