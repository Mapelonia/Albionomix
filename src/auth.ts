import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "@/auth.config";
import { verifyAgainstDummy, verifyPassword } from "@/lib/auth/password";
import { logError } from "@/lib/log";
import { loginSchema } from "@/lib/validation/auth";
import {
  clearLoginFailures,
  ipFromHeaders,
  loginLocked,
  POLICY,
  recordLoginFailure,
  withinLimit,
} from "@/server/security/limits";
import { getUserByEmail } from "@/server/queries/users";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      /**
       * Every sign-in goes through here, including direct posts to /api/auth/callback/credentials,
       * so the throttling lives here and not only in the form's action. A throttled attempt returns
       * null, the same as a wrong password, so it reveals nothing.
       */
      async authorize(raw, request) {
        try {
          const parsed = loginSchema.safeParse(raw);
          if (!parsed.success) return null;
          const { email, password } = parsed.data;

          if (!(await withinLimit(`login:ip:${ipFromHeaders(request.headers)}`, POLICY.loginAttemptsPerIp))) return null;
          if (await loginLocked(email)) return null;

          const user = await getUserByEmail(email);
          const valid = user?.passwordHash
            ? await verifyPassword(password, user.passwordHash)
            : await verifyAgainstDummy(password);
          if (!user || !valid) {
            await recordLoginFailure(email);
            return null;
          }
          await clearLoginFailures(email);
          return { id: user.id, name: user.name, email: user.email };
        } catch (error) {
          // A database outage must not leak details, and must not let anyone in.
          logError("auth.authorize", error);
          return null;
        }
      },
    }),
  ],
});
