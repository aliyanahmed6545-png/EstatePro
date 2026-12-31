import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export const AUTH_COOKIE = "token";
const JWT_ALGORITHM = "HS256";

// The JWT holds only the user id ("sub" = subject). Role, agency and active status
// are loaded fresh from the database on every request, so changes apply immediately.
export const signToken = (userId) =>
  jwt.sign({ sub: String(userId) }, env.jwtSecret, {
    algorithm: JWT_ALGORITHM,
    expiresIn: `${env.jwtExpiresDays}d`,
  });

// Throws if the token is fake, changed or expired
export const verifyToken = (token) => jwt.verify(token, env.jwtSecret, { algorithms: [JWT_ALGORITHM] });

// The website and the API share one address (localhost in development, one Vercel domain in
// production), so the cookie is "first-party" and "lax" works everywhere, including iPhone Safari.
// "lax" also stops other websites from sending the cookie with forms they submit (CSRF protection).
// secure: production is HTTPS only, so the cookie is never sent over plain HTTP.
const cookieOptions = () => ({
  httpOnly: true, // JavaScript in the browser can't read it
  secure: env.isProduction,
  sameSite: "lax",
  path: "/",
});

// persistent: true  → cookie kept for the token's lifetime (survives closing the browser)
// persistent: false → "session cookie", deleted when the browser is closed
export const setAuthCookie = (res, token, { persistent = true } = {}) => {
  res.cookie(AUTH_COOKIE, token, {
    ...cookieOptions(),
    ...(persistent && { maxAge: env.jwtExpiresDays * 24 * 60 * 60 * 1000 }), // in milliseconds
  });
};

export const clearAuthCookie = (res) => {
  res.clearCookie(AUTH_COOKIE, cookieOptions()); // options must match, or the browser keeps the cookie
};
