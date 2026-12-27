import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

// First line of defense: unauthenticated visitors never reach protected pages.
// Server components and server actions re-check the session (see lib/auth/session.ts).
const { auth } = NextAuth(authConfig);
export default auth;

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/crafting-calculator/:path*",
    "/refining-calculator/:path*",
    "/focus-optimizer/:path*",
    "/specializations/:path*",
    "/market-prices/:path*",
    "/settings/:path*",
    "/login",
    "/register",
  ],
};
