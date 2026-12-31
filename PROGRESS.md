# EstatePro — Progress Checklist

Stages follow the build order in CLAUDE.md section 7. Module numbers stay official.
Legend: [x] done and tested · [ ] not done · (later) moved to a later stage on purpose

## Stage 0 — Project setup
### Backend
- [x] Node + Express project, ES modules, `dev` (nodemon) and `start` scripts
- [x] Folder structure (`src/config, models, controllers, routes, middleware, services, validators, utils`)
- [x] `config/env.js` — loads and validates `.env`, stops with a clear message if a value is wrong
- [x] `config/db.js` — MongoDB Atlas connection (`estatepro` database), Windows DNS fix for development
- [x] `app.js` — helmet, CORS allowlist with credentials, JSON body limit, cookie-parser
- [x] Error system — `AppError`, `asyncHandler`, `notFound`, `errorHandler` (one JSON error format)
- [x] `GET /api/health` → `{ status: "ok", db: "connected" }`
- [x] `.env.example`, root `.gitignore`
### Frontend
- [x] Vite + React project (JavaScript)
- [x] Tailwind v4 with EstatePro design tokens (`src/index.css` `@theme`) and Archivo/Inter fonts
- [x] Folder structure, React Router, PublicLayout and DashboardLayout
- [x] `services/api.js` (Axios, `withCredentials`) and health check on the home page
### Other
- [x] Root `package.json`: `npm run dev` starts backend + frontend together (concurrently); also `npm run seed`, `npm run build`, `npm run install:all`
- (later) Git repository and GitHub push — decided to do this after the project is complete
- [x] Stage 0 viva questions and practical assignment (`docs/viva/stage0-module2-viva.md`)

## Module 2 — Authentication and User Management
Decisions: small `Agency` collection; login finds the agency from `AGENCY_SLUG` in `.env`;
JWT holds only the user id and the user is re-checked on every request; first Admin is created by `npm run seed`.
- [x] Step 1 — packages (bcryptjs, jsonwebtoken, zod, express-rate-limit), new `.env` settings, PROGRESS.md
- [x] Step 2 — `Agency` and `User` models
- [x] Step 3 — seed script (`npm run seed`, safe to re-run), Agency "EstatePro" and first Admin created
- [x] Step 4 — login API, rate limit (5 failures / 15 min), HTTP-only cookie, Zod `validate` middleware (tested by script; Postman test by student pending)
- [x] Step 5 — `requireAuth`, `GET /me`, logout
- [x] Step 6 — `requireRole`
- [x] Step 7 — Admin user management APIs (list/search/filter/pages, create, get, edit, activate/deactivate)
- [x] Step 8 — update own profile, change password (logs out other devices via `passwordChangedAt`)
- [x] Step 9 — 37/37 automated API checks pass, incl. the 4 security checks; Postman collection in `docs/postman/`
- [x] Step 10 — frontend setup (Stage 0 frontend items)
- [x] Step 11 — login page ("Keep me signed in"), AuthContext, protected and role routes
- [x] Step 12 — DashboardLayout, Users page (search, filters, pages, add/edit, activate/deactivate), My Profile page
- [x] Step 13 — browser test for both roles (25/25 pass in Edge, desktop + mobile), 15 viva questions, practical assignment
- [ ] Student: test the login flow yourself in the browser and import the Postman collection

**Module 2 status: complete (pending the student's own test).**

## Module 3 — Property Management
Decisions: Agent may change availability, description, features, rooms/floors/furnished, photos and owner details
(not title, price, location, type, purpose, publication, featured, assignment); archive instead of delete
(hard delete only for never-published drafts, Admin); codes `EP-1001`+ from ONE counter shared with plots and
project units; Taxila location list from the design (temporary, Module 8 moves it to Settings); publish needs
≥1 photo + price or "price on request" + city/society; 1 marla = 225 sq ft; slug fixed at creation;
extra type `house_portion`; Agent gets 404 for properties not assigned to them.
- [x] Step 1 — Cloudinary `.env` keys (to fill), `Counter` + atomic reference codes, `referencePrefix` on Agency, location list + `GET /api/locations`, area units
- [x] Step 2 — `Property` model + 6 indexes (all start with `agencyId`), automatic `areaSqft`, one cover photo, `publishProblems()`
- [x] Step 3 — create, list (search/filter/sort/pages), view; Admin vs Agent rules (`accessScope`)
- [x] Step 4 — edit (role-based schema), publish/archive/feature, assign agent, delete rule
- [x] Step 5 — photos: upload, cover, remove (Multer memory + magic-byte check + Cloudinary, rollback on failure)
- [x] Step 6 — public APIs (`/api/public/properties`, `/:slug`, `/locations`) with allowlist DTO + rate limit
- [x] Step 7 — 77/77 automated API checks incl. security; Postman collection updated (Module 3 folders)
- [x] Step 8 — frontend: Properties table (Admin "Properties", Agent "My properties")
- [x] Step 9 — frontend: Add/Edit form with cascading location, Lakh/Crore preview, features, photo upload
- [x] Step 10 — frontend: staff Property view page (gallery, private owner box, publishing actions)
- [x] Step 11 — browser tests 45/45 (Edge, both roles, desktop + mobile), viva questions + assignment (`docs/viva/module3-viva.md`)
- [ ] Student: add one real property yourself, then do the practical assignment

**Module 3 status: complete (pending the student's own test).**

### Brought forward from Module 8 — Locations (Agency Settings)
- [x] `AgencySettings` model (one per agency; Module 8 adds the other settings to it)
- [x] `GET /api/locations` (staff), `PUT /api/locations` (Admin), public list from the database
- [x] Safety rule: places used by any listing can't be removed or renamed (409 lists the reference codes)
- [x] Admin → Locations page (add/remove cities, societies, phases, blocks; save/discard); city filter on Properties
- [x] Tests: 15/15 API, 16/16 browser; Module 3 tests still 77/77 and 45/45

## Module 4 — Residential and Commercial Plot Management
Decisions: plots stay in the Property collection; new types `residential_plot` / `commercial_plot`
(same names as Module 9 unit types); `plotCategory` is set by the server from the type; one API
(`/api/properties` + `kind=plot`) for staff, `/api/public/plots` for the website; sizes compared in sq ft.
- [x] Model: conditional `plotDetails` subdocument + `pre("validate")` rules (required for plots, refused for buildings, no rooms on plots)
- [x] Validators: plot fields, early clear errors; filters kind/category/corner/park/main road/possession/development/phase/block/size range
- [x] 2 compound indexes for plot searches (type + publication + society + areaSqft; type + publication + price)
- [x] Public `GET /api/public/plots`, `/plots/:slug` (published plots only, allowlist DTO incl. plot details)
- [x] 42/42 API checks; Module 3 still 77/77; Postman "Module 4" folder
- [x] Frontend: Plots page (plot columns + filter panel), Add/Edit form shows plot fields and hides rooms, view page plot facts, Agent "My plots"
- [x] Browser tests 25/25; Module 3 still 46/46, Locations 16/16; viva + assignment (`docs/viva/module4-viva.md`)
- [ ] Student: add a real plot and do the practical assignment

**Module 4 status: complete (pending the student's own test).**

## Mobile responsiveness (dashboard)
- [x] Properties, Plots and Users lists show cards on phones (below 768 px), tables on tablets/computers
- [x] Plots filter panel folds behind a "Filters" button on phones (shows how many filters are on)
- [x] Fixed: tables made the whole page slightly too wide on tablets; Locations "×" buttons now 44 px
- [x] Responsive test: 11 pages × 9 screen sizes (320, 360, 375, 390, 412, 430, 768, 1024, 1366 px), 291/291 checks
- [x] Re-ran the Module 3/4/Locations/photos browser tests after the card change: 46/46, 25/25, 16/16, 8/8
- [x] Module 5 pages added to the responsive test (agents list/form/detail, agent's own profile and properties, bulk bar on phones): 471/471

## Module 5 — Agent Management
- [x] User model: `agentProfile` sub-object (slug, designation, bio, specialties, areasCovered, whatsappNumber, showPhone, showEmail, publicationStatus); unique partial slug index; every agent gets a profile automatically
- [x] Admin API `/api/agents`: list (search, status, area, website status, listing counts via aggregation), create, get, edit, status with reassign choice, photo upload/remove (Cloudinary)
- [x] `PATCH /api/properties/bulk-assign` (updateMany, all-or-nothing, active same-agency agent only)
- [x] Deactivating an agent with listings → 409 until Admin chooses "move to agent" or "unassign" (also on the Users page); agent with listings can't become admin
- [x] Agent self: `GET/PATCH /api/agents/me` (strict whitelist), own photo, `GET /api/agents/me/properties`
- [x] Public: `/api/public/agents`, `/api/public/agents/:slug` (published + active, safe fields only); public property shows agent slug when published
- [x] Frontend: Agents list (cards on phones), Add/Edit form with photo and chips, detail page with tabs (Profile, Listings, Leads/Appointments placeholders), bulk "Assign to" on Properties and Plots, agent "Public profile" on My profile, Users page uses the same deactivate dialog
- [x] Tests: API 71/71 (Module 2–4 + Locations still pass), browser 33/33, Postman folders added, viva + assignment (`docs/viva/module5-viva.md`)
- [ ] Student: do the practical assignment

**Module 5 status: complete (pending the student's own test).**

### Extras added after Module 5 — photos and delete
- [x] Every user (Admin too) can add/remove their own photo: My profile → Profile photo (`POST/DELETE /api/auth/me/avatar`); photo shows in the sidebar
- [x] Delete a property or plot: Admin only, and only when it is not live (draft or archived). Live listing → 409 "unpublish or archive it first"
- [x] Delete an agent (agent page or Users page) or an admin (Users page): `DELETE /api/agents/:id`, `DELETE /api/users/:id`. Agent with listings → must choose "move to agent" or "unassign" first. You cannot delete yourself. Their photo is removed from Cloudinary
- [x] Tests: API 24/24 extras + Module 2/3/5 still pass; browser extras 13/13, Module 3/4/5 47/25/33; Users/Profile/Agents fit 320–430 px phones

### Users page → Admins page (student's choice, option 1)
- [x] Sidebar "Users" is now "Admins" (`/admin/admins`; old `/admin/users` redirects). It lists and adds admins only; agents are managed on the Agents page. Same `/api/users` API
- [x] Tests: browser 13/13 (add/delete admin, no role field, fits 320–768 px)

## Module 6 — Lead and Customer Management
- [x] `Lead` model: customer, phone + `phoneNormalized` (indexed), inquiryType, source, status, `statusHistory` (append-only timeline), `notes` (author + time), `listingSnapshot` (EP code + title), `listingRequestDetails` (with up to 3 photos), `constructionDetails` (structure for Module 10), `createdListingId`, `preferredVisitDate`, `consentGiven`, `isRepeat`
- [x] Public (no login): `POST /api/public/inquiries` (listing by reference code, must be published; general contact) and `POST /api/public/listing-requests` (JSON or form-data with photos). `.strict()` refuses status/agent/agencyId/notes/source; honeypot field; 10-minute duplicate check; strict rate limit (`INQUIRY_RATE_LIMIT`, default 5 per 15 min per IP)
- [x] Website listing inquiry → type (property / standalone_plot) from the listing, auto-assigned to the listing's active agent
- [x] Staff API `/api/leads`: list (search name/phone/EP code, status/type/source/agent/date filters in Pakistan time, status counts by aggregation), get, history by phone, record lead, edit, assign (Admin), status (+ note), notes, delete (Admin)
- [x] Agents see only their assigned leads (and only their part of a customer's history); 404 for others' leads
- [x] Delete rules: a listing with leads can't be deleted (archive it); deleting/deactivating an agent moves their listings AND leads; an agent with leads can't become admin
- [x] Frontend: Leads (status chips with counts, filters, "Unassigned" highlight, cards on phones), Listing requests view, lead page (call/WhatsApp, status + timeline, notes, assign, earlier inquiries), Record lead form with listing picker, "Create listing from this request" (prefilled property form, linked back), agent "My leads", agent page Leads tab
- [x] Tests: API 74/74 (Modules 2–5 + extras still pass), browser 36/36 incl. 4 pages × 9 widths; Module 3/4/5/extras browser tests still pass; Postman folders added; viva + assignment (`docs/viva/module6-viva.md`)
- [ ] Student: do the practical assignment

**Module 6 status: complete (pending the student's own test).**

## Module 7 — Appointment and Property Visit Management
Decisions: every visit belongs to a lead; Agent may only **confirm, complete and add notes** on their own visits
(schedule, edit, reschedule, cancel and changing the agent are Admin only); reschedule keeps the old visit as
"rescheduled" and creates a new one; a clash is a warning (409 `CLASH`) that the Admin can override; no date library
(Pakistan has no daylight saving, always UTC+05:00).
- [x] `Appointment` model: lead, optional listing (+ `listingSnapshot`), agent, customer name/phone, `scheduledAt` (UTC), `durationMinutes`, `endsAt` (set by the server), place, status, `statusHistory` with notes, `cancelReason`, `outcomeNotes`, notes, `rescheduledFrom` / `rescheduledTo`; 4 indexes starting with `agencyId`
- [x] Status rules in one place (`NEXT_STATUSES`): pending → confirmed / completed / cancelled / rescheduled; confirmed → completed / cancelled / rescheduled; the others are final
- [x] API `/api/appointments`: list (views today / upcoming / past in Pakistan time, status/agent/lead/date filters, status counts), get, schedule, edit, confirm, reschedule, cancel (reason required), complete (outcome required, optional new lead status), notes; `GET /api/leads/:id/appointments`
- [x] Same-agency checks for lead, listing and agent; Agents get 404 for other agents' visits and 403 for Admin-only actions
- [x] Clash check (overlap query `start < otherEnd AND end > otherStart`, same agent, open visits)
- [x] Lead link: scheduling moves the lead to "Visit scheduled"; reschedule / cancel / complete add lead notes; a lead with visits can't be deleted; a listing with visits can't be deleted
- [x] Agent hand-over: deactivating/deleting an agent moves their open visits too (visits can't be left unassigned)
- [x] Frontend: Appointments page (Today / Upcoming / Past / Calendar tabs, status chips, agent and date filters, cards on phones), in-house week calendar (7 columns on computers, one day under another on phones), visit page (call/WhatsApp, actions by role, complete / reschedule / cancel windows, clash warning with "Schedule anyway", history and reschedule links), "Schedule visit" page from the lead, Visits section on the lead page, agent page Appointments tab, agent dashboard "Today's visits", deactivate dialog counts visits
- [x] Tests: API 48/48 with the server running in New York time (proves times don't depend on the server); browser 38/38 with the browser in New York time, incl. 7 admin + 4 agent pages × 9 widths; Module 5/6/extras/admins browser tests still pass; Postman folder "Module 7"; viva + assignment (`docs/viva/module7-viva.md`)
- [ ] Student: do the practical assignment

**Module 7 status: complete (pending the student's own test).**

## Module 9 — Real Estate Projects and Project Units
Decisions: **archive together**: archiving a project archives all its units, and moving it back to draft does NOT
republish them. Hard delete is allowed only for a never-published project whose units have no leads or visits (it
removes its units and photos). An **Agent** sees assigned units and their project read-only, and may change only
`availabilityStatus` and `description`. The projects API is Admin only. Unit counts are **calculated** (aggregation),
not stored as counters.
- [x] `Project` model: name, slug, type, embedded `developerDetails`, structured location, photos (cover), amenities, floors, planned units, starting price / price on request, installments, dates, status, publication, featured; `publishProblems()`
- [x] `ProjectUnit` model (own collection, `projectId` reference): EP `referenceCode`, slug, unit number (unique per project), type, floor (0 = ground, negative = basement), block, size + `areaSqft`, rooms, price / price on request / negotiable / installments, purpose, photos, features, agent, availability, publication
- [x] Projects API (Admin): list with unit counts, CRUD, photos, publish / feature / archive (cascades to units), safe delete
- [x] Units API: list per project (with availability counts), all/my units, add one, **bulk add** (`insertMany`, up to 200, duplicates → 409 and nothing created, EP codes reserved in one `$inc`), edit (Agent: 2 fields), publish (only inside a published project), assign, photos, safe delete
- [x] Public API: published projects (with available / total / from price of published units), project by slug (with unit types), units with filters (type, floor, block, purpose, price, availability, sort), unit by slug; internal fields hidden
- [x] Inquiries: an EP code can be a property OR a unit (`project_unit`); `projectSlug` → `project` lead; leads go to the unit's agent; staff can record project/unit leads; visits copy the lead's project/unit
- [x] Agent hand-over and role change also count and move units; locations in use by projects can't be removed
- [x] Frontend: Projects list (available / total bar, cards on phones), project form (6 sections + photos), project page (facts, publish / feature / archive / delete, units table with availability chips and counts, type / floor / website filters, search, "Add many units" window with preview), unit form, unit page (Admin: publish / archive / assign / photos / delete; Agent: quick update only), "My project units" for agents, lead page links to the unit or project
- [x] Tests: API 72/72 (incl. cross-agency proofs: another agency's project/unit → 404 for add, bulk add, read, inquiries and staff leads; drafts/archived/internal fields hidden publicly); browser 40/40 incl. 7 admin + 2 agent pages × 9 widths; older API tests (M3 77, M4 42, M5 71, M6 74, M7 48, extras 24, locations 15) and browser tests (M3 47, M4 25, M5 33, M6 36, M7 38) still pass; Postman folders "Module 9" (26 requests); viva + assignment (`docs/viva/module9-viva.md`)
- [ ] Student: do the practical assignment

**Module 9 status: complete (pending the student's own test).**

## Module 10 — Construction Service Inquiries and Portfolio
Inquiries and showcase only. No construction tracking, contractors, materials, labour or payments.
- [x] `Lead.constructionDetails` (nested, optional) reshaped to the spec: `requestedService` (8 services), `siteLocation { city, society, block, address }`, `plotSize { value, unit }`, `estimatedBudget`, `desiredStartDate`, `description`, up to 5 `images`; index for the service filter
- [x] Public `POST /api/public/construction-inquiries`: JSON or multipart (`data` + up to 5 photos), `.strict()` validation (status / agent / agencyId / source / notes / image URLs refused), rate limit, honeypot, 10-minute duplicate check, real-image byte check, photos rolled back if saving fails (one shared helper with listing requests)
- [x] Staff reuse Module 6: `GET /api/leads?inquiryType=construction_service&requestedService=…` + status / agent / date filters, assign, status, notes, history, repeat customers; agents see only their own
- [x] `ConstructionPortfolio` model (separate small collection): title, slug, serviceType, `builtBy` (defaults to the agency name, or a partner builder), free-text location, completionYear, plotSize, description, photos with cover + `label` before / after / other, isFeatured, publicationStatus, publishedAt
- [x] Admin API `/api/portfolio`: list / filter, CRUD, photos (upload, cover, label, remove), publish / feature / archive, delete only if never published
- [x] Public API: `GET /api/public/portfolio` (published, filter by service, featured) and `/:slug` (photos with labels, `builtBy`, `inquiry.requestedService` for the "Want to build yours?" form); allowlist DTO
- [x] Frontend: "Construction inquiries" page (service / site / budget columns, service filter, cards on phones), "What they want built" box on the lead page, Portfolio list, portfolio form with before / after photo labels and publish / feature / archive / delete; menu links enabled
- [x] Tests: API 77/77 (incl. public form can't set status / agent / agencyId, only published items public, cross-agency 404); browser 29/29 incl. 5 pages × 9 widths; regression API M3 77, M5 71, M6 74, M7 48, M9 72 and browser M3 47, M6 36, M9 40 still pass; Postman folders "Module 10" (20 requests); viva + assignment (`docs/viva/module10-viva.md`)
- [ ] Student: do the practical assignment

**Module 10 status: complete (pending the student's own test).**

## Module 8 — Dashboard, Reports and Agency Settings
- [x] `AgencySettings` extended: agencyName (kept in step with `Agency.name`), constructionBrandName, description, logo, email, phone + whatsappNumber (stored normalized `92…` for `tel:` / `wa.me`), address, city, socialLinks (https only), theme colours, SEO title / description; locations stay in the same document. The reference code prefix stays on `Agency.referencePrefix` and is edited through the settings API
- [x] `Testimonial` model + Admin CRUD (`/api/testimonials`, photo upload, draft / published / archived, display order)
- [x] `ActivityLog` model + `services/activityService.js`: `logActivity()` (never throws) and the `track()` / `audit()` route middleware, which logs after a successful response. Hooked into properties, plots, leads, appointments, projects, units, agents / users, portfolio, testimonials, settings, locations, and login
- [x] `GET /api/dashboard/admin`: properties by availability, projects and available units, active agents, new / unassigned leads, leads by status, pending and today's visits, construction inquiries this month, inquiries per month (6 Karachi months), latest leads, recent activity. Uses `$match`, `$group`, `$count`, `$facet`
- [x] `GET /api/dashboard/agent`: only the agent's own properties, units, open / new leads, upcoming visits (7 days), completed visits and conversions this month, today's visits, leads to follow up
- [x] `GET /api/reports?from&to`: properties by type × status, projects by status, units by availability / type (stock today); leads by status / type / source, conversion rate, monthly trend (timezone-correct, missing months filled), leads per agent (`$lookup`), appointment statistics + per agent (date range)
- [x] `GET /api/activity` (Admin; filters: area, action, person, dates, search; paginated)
- [x] Public: `GET /api/public/settings` (allowlist) and `GET /api/public/testimonials` (published only, allowlist)
- [x] Portfolio "Built by" default now = Settings → construction brand name (else the agency name)
- [x] Frontend (Recharts installed):
  - Admin dashboard matching the design: 6 KPI cards, inquiries-per-month chart + table view, leads by status, latest leads, today's visits, recent activity
  - Agent dashboard with the agent's own KPIs, visits, leads to follow up, and properties
  - Reports page: date range + presets, charts, per-agent chart and table, stock tables
  - Settings with tabs: profile + logo, contact & WhatsApp (wa.me preview), locations (reuses the editor), SEO & theme
  - Testimonials manager
  - Activity log with filters in the URL
  - Menu links enabled
- [x] Chart colours `#1F7A55` / `#C28A2C` checked with a colour-blind palette validator; one series → no legend; every chart has a table view
- [x] Tests:
  - API 118/118: 401/403 for every role, agent isolation, timezone month boundary, date-range validation, settings normalization and https rule, public allowlists, cross-agency 404, logging of successful requests only
  - Browser 39/39, including 9 pages × 9 widths
  - API regression still passes: M2 37, M3 77, M4 42, M5 71, M6 74, M7 48, M9 72, M10 77
  - Browser regression still passes: M6 36, M7 38, Locations 16, M10 29
- [x] Postman: 4 "Module 8" folders (22 requests); viva + assignment in `docs/viva/module8-viva.md`
- [x] Branding from Settings (student's request): the agency name + logo (`BrandContext`, read from `/api/public/settings`) show in the sidebar, the phone top bar, the login page, the website header and footer, and the browser tab title. They update right after saving, with no code change. No logo = default house mark. Long names are cut off with "…". "Powered by EstatePro" line in the sidebar. Browser test 11/11 (incl. 320–1024px)
- [ ] Student: do the practical assignment

**Module 8 status: complete (pending the student's own test).**

## Module 1 — Public Website
- [x] Layout: contact top bar (address, phone, WhatsApp), sticky header with Buy / Rent / Plots / Projects / Construction / Agents / About / Contact, Staff login, Call now, phone menu; 4-column footer from Settings (name, description, social links, office)
- [x] Home: hero + search card (Buy / Rent / Plots / Project units, society from the location list, popular societies), featured listings, latest plots table (Residential / Commercial), projects with units available, construction + portfolio preview, agents, testimonials, contact strip
- [x] Properties (`/properties?purpose=sale|rent`) and Plots (`/plots`): filter sidebar (search, city → society → phase → block, type, price, size + unit, bedrooms, plot category, corner / park / main road, possession, development), active chips, sort, pagination; **all filters in the URL**, bad URL values ignored
- [x] Property / plot detail: gallery ("View all N photos"), ref code, price in Lakh/Crore + exact digits, negotiable, key facts, description, features, location + Google Maps, agent, inline inquiry form, similar listings; a plot opened under `/properties` moves to `/plots`
- [x] Projects list (filters), project detail (stats, units table/cards with URL filters, amenities, gallery, developer, location, installment note), unit detail (falls back to the project's cover photo)
- [x] Agents list + profile with the agent's listings
- [x] Construction page: services, portfolio with service filter + before/after pop-up ("Built by …"), consultation form with up to 5 photos
- [x] Sell or rent your property: "How it works" + form with up to 3 photos → `property_listing_request` lead
- [x] About, Contact (office details + general inquiry form), Privacy policy, 404 ("This listing is not available" for missing slugs)
- [x] **WhatsApp / Send inquiry / Call now** on every property, plot, project and unit page through ONE `ContactActions` component; WhatsApp = `wa.me/<Settings number>?text=` with ref code, name, place, price (left out when "Price on request") and a visit request; no lead on WhatsApp click; Construction and Contact pages also have WhatsApp + Call
- [x] Forms save Leads: property, standalone_plot, project, project_unit, general_contact, construction_service, property_listing_request (server sets type, source "website", status "new"); consent checkbox + hidden honeypot
- [x] One PKR formatter (`utils/money.js`) for website and dashboard; page titles + meta descriptions per page (`usePageMeta`), dashboard tab "Staff dashboard", login tab "Staff login"
- [x] Loading skeletons, error with "Try again", empty states; accessible labels (`htmlFor`), skip link, `aria-current`, 44px touch targets
- [x] Tests: browser 82/82, covering home, listings with URL filters, all detail pages, the WhatsApp/tel links, the 7 form types creating the right Lead, no owner details in the page, and 16 pages × 9 widths (320–1366px) with no sideways scroll. Browser regressions still pass: M3 47, M6 36, M8 39, M9 40, M10 29, branding 11
- [x] Viva + assignment in `docs/viva/module1-viva.md`
- [ ] Student: fill in real WhatsApp / phone in Settings, publish a listing, and do the practical assignment

**Module 1 status: complete (pending the student's own test).**

## Remaining modules (in build order)
- [x] Module 6 — Lead and Customer Management
- [x] Module 7 — Appointment and Property Visit Management
- [x] Module 9 — Real Estate Projects and Project Units
- [x] Module 10 — Construction Service Inquiries and Portfolio
- [x] Module 8 — Dashboard, Reports and Agency Settings
- [x] Module 1 — Public Website
- [ ] Integration, security review, testing, documentation, Git/GitHub, deployment

## Notes for later
- The first Admin's password was typed in chat during development. Change it to a strong one (My profile → Change password) before real agency use.
- Module 9 → Module 1: public project pages at `/projects/<slug>` and unit pages at `/units/<slug>` (APIs ready). A unit without photos should show the project's cover photo.
- Module 10 → Module 1: the public Construction Services page shows the published portfolio ("Built by …"), the "Build my house" form (calls `/api/public/construction-inquiries`; "Want to build yours?" preselects `inquiry.requestedService`), and WhatsApp / Call buttons from AgencySettings.
- Module 8 → Module 1: the website reads its phone, WhatsApp, logo, social links, SEO and theme from `GET /api/public/settings`, and testimonials from `GET /api/public/testimonials`. Fill in Settings → Contact & WhatsApp before building Module 1.
- Module 8: the test DB cleanup deletes activity-log rows created during a test run; real use of the app while tests run would lose those rows too.
- Staff can't yet record a construction inquiry by hand (WhatsApp / phone); they can record it as a general lead with a note. Add if needed.
- Schedule-visit page picks a property only; a visit for a unit/project lead copies the lead's unit/project automatically.
- An Agent can mark a future visit as completed (e.g. done early). If the agency wants to block that, add a check in `completeAppointment`.
- Prices: headline in Lakh/Crore ("PKR 1.45 Crore"); exact digits use the browser's en-PK grouping.
- `npm audit` shows 2 moderate warnings in `nodemon` (dev tool only). Re-check before deployment; do not use `--force`.
- On Render, set `app.set("trust proxy", 1)` so the login rate limiter sees each visitor's real IP, not the proxy's.
- Frontend bundle (1.3 MB) holds the dashboard and the website together; before deployment, load the dashboard pages with `React.lazy` so website visitors download less (Vite shows a size warning, not an error).
- The public API allows 600 requests per 15 minutes per IP (`publicReadLimiter`); one home page view makes about 9. Many Pakistani mobile users share one IP (carrier NAT), so watch for 429 errors after launch and raise the limit if needed.
- Production cookies need `secure: true` and `sameSite: "none"` (Vercel + Render are different sites); review at deployment.
