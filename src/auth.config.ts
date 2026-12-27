import type { NextAuthConfig } from "next-auth";

/**
 * Edge-safe Auth.js config shared by the proxy and the full config in `auth.ts`.
 * It must not import the database or password hashing.
 */
const AUTH_PAGES = ["/login", "/register"];

export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 14 },
  providers: [],
  callbacks: {
    // Shared with the proxy, which reads the session without the full config in auth.ts.
    jwt({ token, user }) {
      if (user?.id) token.sub = user.id;
      return token;
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
    authorized({ auth, request }) {
      const { pathname, search } = request.nextUrl;
      const signedIn = Boolean(auth?.user?.id);

      if (AUTH_PAGES.includes(pathname)) {
        return signedIn ? Response.redirect(new URL("/dashboard", request.nextUrl)) : true;
      }
      if (signedIn) return true;

      // Returning false sends the visitor to `pages.signIn`; keep the destination.
      const login = new URL("/login", request.nextUrl);
      login.searchParams.set("callbackUrl", `${pathname}${search}`);
      return Response.redirect(login);
    },
  },
} satisfies NextAuthConfig;
