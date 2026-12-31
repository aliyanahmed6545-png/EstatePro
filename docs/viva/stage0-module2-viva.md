# EstatePro — Viva Preparation: Stage 0 and Module 2

Answer each question in your own words first, then compare with the model answer.

---

## Part A — Stage 0: Project Setup (15 questions)

**1. What is the MERN stack and which part does what in EstatePro?**
MongoDB stores the data (users, later properties and leads). Express is the web framework that receives HTTP requests on the backend. React builds the user interface in the browser. Node.js runs JavaScript on the server. In EstatePro, React (frontend/) calls the Express API (backend/), which reads and writes MongoDB Atlas through Mongoose.

**2. Why are the frontend and backend separate projects?**
They run in different places (browser vs server), are deployed separately (Vercel vs Render), have different dependencies, and can be developed and tested independently. The backend can also serve other clients later, such as a mobile app.

**3. Why are `app.js` and `server.js` separate files?**
`app.js` builds the Express app (middleware, routes, error handling). `server.js` starts it: loads settings, connects to the database, then listens on a port. Keeping them apart means the app can be tested without starting a real server, and startup order (database first) is in one clear place.

**4. What is `.env` and why is it never committed to Git?**
It holds environment-specific settings and secrets: the MongoDB connection string with its password and the JWT secret. Anyone who has them can read the database or forge logins. `.gitignore` excludes it; `.env.example` documents the variable names with fake values.

**5. What does `config/env.js` do and why "fail fast"?**
It loads `.env`, checks every required variable (present, correct format, JWT secret long enough), and stops the server with a clear message if something is wrong. Finding a missing setting at startup is far easier than a confusing crash later when a user tries to log in.

**6. What is middleware in Express?**
A function that runs between receiving a request and sending the response, with access to `req`, `res` and `next`. It can modify the request, end it with a response, or call `next()` to pass control on. Examples in EstatePro: helmet, cors, express.json, cookie-parser, requireAuth, validate, errorHandler.

**7. Why does middleware order matter in `app.js`?**
Express runs middleware top to bottom. Security headers and CORS must apply before routes; the body parser must run before controllers read `req.body`; `notFound` and `errorHandler` must be last so they only catch what nothing else handled.

**8. What is CORS and why do we need an allowlist?**
Cross-Origin Resource Sharing is a browser rule: a page from one origin (http://localhost:5173) may only read responses from another origin (http://localhost:5000) if that server allows it. Our backend allows only the addresses in `CLIENT_URL`, so other websites can't use a visitor's browser to call our API.

**9. Why is `credentials: true` needed in CORS and `withCredentials: true` in Axios?**
By default browsers don't send cookies on cross-origin requests. Both settings are required for the HTTP-only login cookie to be sent and accepted: the server must allow credentials (and name an exact origin, not `*`), and the frontend must ask to include them.

**10. How does the Vite frontend talk to the Express backend?**
Vite serves the React app on port 5173. Components call functions in `services/`, which use one Axios instance whose `baseURL` comes from `VITE_API_URL` (http://localhost:5000/api). The browser sends the HTTP request to Express, which answers with JSON.

**11. What does helmet do?**
It sets security-related HTTP headers, for example `X-Content-Type-Options: nosniff` and a Content Security Policy, and removes `X-Powered-By: Express` so we don't advertise our technology to attackers.

**12. Explain the error-handling design (AppError, asyncHandler, notFound, errorHandler).**
`AppError` is an error we throw on purpose with a status code (`throw new AppError("User not found", 404)`). `asyncHandler` forwards errors from async controllers. `notFound` turns unknown URLs into a 404 error. `errorHandler` converts every error into one JSON shape `{ success: false, message }`, hides internal details for unexpected 500 errors and logs them on the server.

**13. What does `/api/health` return and why is it useful?**
`{ status: "ok", db: "connected" }` (or 503 with the real database state). Deployment platforms and developers use it to check that the API is running and connected to MongoDB, without logging in.

**14. Why did we use `mongodb+srv://` and what was the Windows DNS problem?**
An SRV connection string lets the driver discover all cluster servers via a DNS lookup. On this Windows network Node's resolver refused that SRV lookup (`querySrv ECONNREFUSED`), so in development we point Node at public DNS servers (8.8.8.8, 1.1.1.1). Production doesn't need it.

**15. Why do we put design colours in the Tailwind theme instead of typing hex codes in each page?**
One source of truth: `bg-primary`, `text-muted`, `border-line` are defined once in `src/index.css` (`@theme`). Every page stays consistent with the approved design, and changing a colour later means editing one line.

### Stage 0 practical assignment
1. Add `GET /api/version` that returns `{ name: "EstatePro API", version }`, reading the version from `backend/package.json`. Put the logic in a controller and a route file like `/api/health`.
2. Show the version under "System status" on the home page.
3. In `.env`, change `CLIENT_URL` to `http://localhost:5999` and restart the backend. Open the home page and explain, using the browser's Network/Console tab, exactly why the health check now fails. Then change it back.

---

## Part B — Module 2: Authentication and User Management (15 questions)

**1. How does bcrypt protect passwords?**
bcrypt is a one-way, deliberately slow hash with a random salt. We store only the hash (`$2b$12$...`). The salt makes identical passwords produce different hashes; the cost factor 12 (2¹² rounds) makes each guess slow, so brute-forcing stolen hashes is impractical.

**2. How does login check a password if the original is never stored?**
`bcrypt.compare(typed, storedHash)` reads the salt and cost from the stored hash, hashes the typed password the same way, and compares the results. Same result = correct password.

**3. What is inside our JWT and is it secret?**
Header, payload `{ sub: userId, iat, exp }` and a signature. The payload is only Base64-encoded: anyone can read it, so we never put secrets in it. The signature, made with `JWT_SECRET`, makes it impossible to change without being detected.

**4. Why does our JWT contain only the user id, not the role?**
`requireAuth` loads the user from the database on every request. If an Admin changes a role or deactivates someone, it applies immediately instead of when the token expires.

**5. Why store the token in an HTTP-only cookie instead of localStorage?**
JavaScript can read localStorage, so an XSS attack could steal the token. An HTTP-only cookie is invisible to JavaScript and sent by the browser automatically. We also use `sameSite` and, in production, `secure`.

**6. Explain the cookie settings for development vs production.**
Development: `httpOnly`, `sameSite: "lax"`, `secure: false` (localhost ports count as the same site; no HTTPS). Production: Vercel and Render are different sites, so `sameSite: "none"`, which browsers only accept with `secure: true` (HTTPS).

**7. What is the difference between 401 and 403?**
401 Unauthorized: we don't know who you are (no cookie, invalid or expired token). 403 Forbidden: we know who you are but you may not do this (an Agent calling an Admin route, a deactivated account).

**8. Walk through the middleware chain for `PATCH /api/users/:id/status`.**
helmet → cors → express.json → cookie-parser → `requireAuth` (cookie → verify JWT → load user → active? → set `req.user`, `req.agencyId`) → `requireRole("admin")` → `validate(updateStatusSchema)` → controller `updateUserStatus` → response, or `errorHandler` if anything throws.

**9. How do we stop a request from setting another agency's `agencyId`?**
`req.agencyId` is taken only from the logged-in user in `requireAuth`. Zod schemas don't include `agencyId`, so `validate` strips it from the body. Every query includes `{ agencyId: req.agencyId }`, so an Admin can't read or change users of another agency even with a guessed id. Our tests sent a fake `agencyId` and proved it was ignored.

**10. How do we guarantee the password hash never leaks?**
Two layers: `select: false` on `passwordHash` (normal queries don't load it) and a `toJSON`/`toObject` transform that deletes it whenever a user is serialized. The automated tests scanned every response for "passwordHash".

**11. Why do "unknown email" and "wrong password" return the same message, and why the dummy hash?**
Different messages, or different response times, would let an attacker discover which emails have accounts (user enumeration). We return "Invalid email or password" for both, and when the email doesn't exist we still run one bcrypt comparison so both take about the same time.

**12. How does the rate limiter work and why skip successful logins?**
`express-rate-limit` counts failed login responses per IP: after 5 failures in 15 minutes it answers 429. Successful logins don't count, so several staff in one office (same IP) aren't blocked by each other's normal logins.

**13. Why do we create the first Admin with a seed script instead of a sign-up page?**
A public sign-up would let anyone create a staff account, possibly as Admin. The seed script runs once on the server, using values only the server owner controls (`.env`). After that, only Admins create users. The script is idempotent: running it again changes nothing.

**14. How does the frontend know who is logged in after a page refresh?**
React state is lost on refresh and JavaScript can't read the HTTP-only cookie. On start, `AuthContext` calls `GET /api/auth/me`; the browser sends the cookie automatically. If valid, the backend returns the user; if 401, nobody is logged in. `ProtectedRoute` shows a spinner until this check finishes.

**15. Are `ProtectedRoute` and `RoleRoute` security? Why do we still need backend checks?**
No, they only improve the user experience (redirecting to the right page). Anyone can call the API directly with Postman or change the frontend code. Real security is enforced on the backend by `requireAuth` and `requireRole` on every request, which our tests proved (Agent → 403).

### Module 2 practical assignment
1. **Backend:** add `GET /api/users/stats` (Admin only) that returns `{ total, admins, agents, active, inactive }` for the caller's agency. Use `countDocuments` with `{ agencyId: req.agencyId }`. Remember: this route must be declared **before** `/:id` in `userRoutes.js` — explain why.
2. **Frontend:** show these numbers as five small cards at the top of the Users page, styled like the dashboard stat cards in `AdminDashboard.dc.html`.
3. **Test in Postman:** call it as Admin (200), as Agent (403) and logged out (401). Save the three requests in the EstatePro collection.
4. **Explain in writing (5–6 lines):** what would go wrong if you forgot `{ agencyId: req.agencyId }` in the stats query once EstatePro serves several agencies.
