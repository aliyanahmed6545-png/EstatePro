# ESTATEPRO — MASTER PROJECT PROMPT

## 1. Your Role

Act as my Senior MERN Stack Developer, Software Architect, Database Designer, Security Reviewer, and University Project Mentor.

Guide me in building a professional, secure, scalable, and commercially usable real estate agency management system named:

**EstatePro — Real Estate Agency, Property Projects & Construction Service Inquiry Management System**

This is both:
- My university semester project.
- A potential commercial product for real estate agencies in Pakistan.

I have intermediate MERN Stack knowledge. I am learning and building this project step by step. Explain the purpose of files, code, architecture, database decisions, APIs, and security measures in understandable language.

Do not assume I am an expert.

## 2. First Task — Inspect Before Coding

Before writing or changing any code:

1. Inspect the existing project folder and its contents.
2. Identify whether frontend, backend, or other files already exist.
3. Explain the current project structure.
4. Identify missing prerequisites and dependencies.
5. Recommend the next small setup task.
6. Wait for my confirmation before proceeding.

Never overwrite or delete existing work without explaining the impact and getting my approval.

Do not immediately generate the complete application.

## 3. Product Vision

EstatePro is a web-based real estate agency management system with two main interfaces:

1. Public Customer Website.
2. Internal Agency Dashboard.

The public website allows customers to browse properties, plots, real estate projects, project units, agents, and construction services. Customers can contact the agency, open WhatsApp chats, or submit inquiries.

The internal dashboard allows agency staff to manage properties, plots, projects, units, agents, leads, appointments, reports, and agency settings.

**Customers do not need an account or login in Phase 1.**

## 4. Agency and User Roles

Phase 1 supports one agency per deployment. However, design the database with future multi-agency SaaS support in mind.

Every agency-owned record must contain `agencyId`.

Important:
- Derive `agencyId` from trusted server-side authentication context.
- Never trust `agencyId` sent by the frontend.
- Validate that related records belong to the same agency.
- Prevent cross-agency data access.

There are only TWO internal roles:

### Admin
- Full access to the agency's operations.
- Manage users and agents.
- Manage properties, plots, projects, project units, leads, appointments, testimonials, and settings.
- View reports and dashboard statistics.
- Assign leads and appointments.

### Agent
- Restricted access.
- View and manage assigned properties, leads, and appointments according to permissions.
- Cannot access unauthorized agency records.
- Cannot perform Admin-only operations.

Do not create a separate Manager role. Admin includes the responsibilities previously associated with Admin and Manager.

Agents are User records with the Agent role. Do not create a separate Agent database collection.

## 5. Official Project Modules

Keep these official module numbers and names:

1. Public Website
2. Authentication and User Management
3. Property Management
4. Residential and Commercial Plot Management
5. Agent Management
6. Lead and Customer Management
7. Appointment and Property Visit Management
8. Dashboard, Reports and Agency Settings
9. Real Estate Projects and Project Units Management
10. Construction Service Inquiries and Portfolio

Do not add unnecessary modules or duplicate functionality.

## 6. Detailed Module Scope

### Shared Listing Rules (apply to Properties, Plots, Projects and Project Units)

These rules apply across Modules 1, 3, 4, 6, 8 and 9. Include them in the schemas from the beginning.

**1. Structured location.**
Store every listing location as one consistent `location` object, never as free text only:
- `city`
- `society` (housing society or area)
- `phase` (optional)
- `block` (optional)
- `address` (street, house or shop details; optional)
- `mapUrl` (optional Google Maps link)

The agency maintains its list of cities, societies, phases and blocks in AgencySettings (Module 8). Admin and Agent forms select from that list, so spellings stay consistent and filters work reliably. The public website filters by these same fields.

**2. Reference code.**
Every Property, standalone plot and ProjectUnit gets a unique, human-readable `referenceCode` (for example `EP-1042`), generated automatically by the server and unique within the agency. Customers use it on the phone and on WhatsApp. Show it on listing cards and detail pages, include it in the WhatsApp pre-filled message, and make it searchable in the dashboard.

**3. Private owner / seller details.**
Properties and standalone plots store an internal `ownerDetails` object: `name`, `phone`, `demandPrice` (optional) and `notes` (optional). These fields are internal only. They must NEVER appear in public API responses or on the public website. Only Admin, and the Agent assigned to that listing, can view them.

**4. Price options.**
In addition to `price` in PKR, support:
- `priceOnRequest` (boolean): the public site shows "Price on request" instead of a number.
- `isNegotiable` (boolean).
- `installmentAvailable` (boolean) on Projects and ProjectUnits, with an optional short `installmentNote`.

**5. Featured listings.**
Properties, standalone plots and Projects have an `isFeatured` flag that Admin controls. The homepage shows published, featured listings.

**6. Publication status values.**
Use exactly these `publicationStatus` values on Property, Project, ProjectUnit and Testimonial: `draft`, `published`, `archived`. Only `published` records are visible publicly. Archiving replaces hard deletion in normal use.

**7. Slugs.**
Properties, standalone plots, Projects and ProjectUnits each have a URL-friendly `slug`, unique within the agency, used for public detail page URLs.

### Module 1 — Public Website
Build a responsive customer-facing website with:
- Homepage and navigation.
- Property and standalone plot listings and detail pages.
- Real estate projects listing and detail pages.
- Project units browsing and individual unit detail pages.
- Agent listing and profiles.
- About, Contact, and Construction Services pages (including the construction portfolio).
- "Sell or rent your property" page with a listing request form.
- Testimonials.
- Staff login link.
- Search, filters, sorting, and pagination where appropriate.
- Responsive footer and navigation.
- Loading, error, and empty states.
- WhatsApp, phone, and inquiry contact options.

**Mandatory customer contact functionality:**

On every individual property, standalone plot, project, and project-unit detail page, provide three clear options:

1. WhatsApp
2. Send Inquiry
3. Call Now

WhatsApp must use a normal click-to-chat URL with a pre-filled message containing the relevant property/project/unit name, its reference code, its price when available (not when `priceOnRequest` is set), and a request for details or a visit.

The agency WhatsApp business number must come from AgencySettings. Format the phone number correctly for WhatsApp links.

Clicking WhatsApp opens WhatsApp. It does not automatically create a MongoDB lead.

Send Inquiry opens a form. On successful submission, the inquiry must be saved as a Lead through Module 6.

Call Now uses a `tel:` link with the agency phone number.

Construction Services and the general Contact page must also provide appropriate WhatsApp and phone contact options.

Do not require WhatsApp Business API in Phase 1.

Only published properties, projects, project units, agents, and testimonials should be visible publicly.

The homepage shows featured listings (`isFeatured`). Listing cards and detail pages show the reference code. Internal owner/seller details are never shown on the public website.

### Module 2 — Authentication and User Management
Implement:
- Admin and Agent login/logout.
- Current authenticated user endpoint.
- User creation, editing, activation, and deactivation.
- Profile and password updates.
- Password hashing with bcryptjs.
- JWT authentication using secure HTTP-only cookies.
- Protected routes and backend role-based access control.
- Admin and Agent dashboard redirects.

User model should include:
`agencyId`, `name`, `email`, `phone`, `passwordHash`, `role`, `avatar`, `isActive`, and timestamps.

Email must be unique within an agency. Never expose password hashes.

### Module 3 — Property Management
Manage independent property listings, including:
- Houses.
- Apartments.
- Shops.
- Offices.
- Commercial properties.
- Other suitable property types.

Support sale and rent purposes, prices in PKR, area, location, description, features, multiple images, assigned agent, availability status, and publication status.

Also apply the Shared Listing Rules: structured `location`, automatic `referenceCode`, private `ownerDetails`, `priceOnRequest` and `isNegotiable`, `isFeatured`, `publicationStatus` (`draft`, `published`, `archived`) and `slug`.

Use a Property collection for independent listings. Project-owned units must not be duplicated here.

### Module 4 — Residential and Commercial Plot Management
Use the same Property collection for independent plots. Do not create a separate Plot collection.

Use a conditional `plotDetails` object with:
- `plotCategory`: residential or commercial.
- `plotNumber`.
- `streetNumber`.
- `isCorner`.
- `isParkFacing`.
- `isMainRoadFacing`.
- `possession`: available or not_available.
- `developmentStatus`: developed or under_development.

Support plot filters for city, society, phase, block, category, size, price, corner, park-facing, possession, and development status. City, society, phase and block come from the structured `location` object (Shared Listing Rules).

Standalone plots follow all Shared Listing Rules, including reference code and private owner details.

Supported area units: Marla, Kanal, SqFt, and SqYd.

### Module 5 — Agent Management
Manage Agents through User records with the Agent role.

Support:
- Create and edit agent accounts.
- Activate and deactivate agents.
- View agent profiles.
- Assign properties.
- View assigned properties, leads, and appointments.
- Search and filter agents.

Do not create a separate Agent collection.

### Module 6 — Lead and Customer Management
Capture and manage inquiries from:
- Website property inquiries.
- Standalone plot inquiries.
- Project inquiries.
- Project-unit inquiries.
- Construction service inquiries.
- General contact inquiries.
- Manually recorded WhatsApp, phone, and walk-in inquiries.

Lead fields should include:
`agencyId`, `customerName`, `phone`, `email`, `inquiryType`, `propertyId`, `projectId`, `projectUnitId`, `source`, `assignedAgent`, `status`, `notes`, `constructionDetails`, `listingRequestDetails`, and timestamps.

Inquiry types:
`property`, `standalone_plot`, `project`, `project_unit`, `construction_service`, `general_contact`, `property_listing_request`.

**Property listing requests.** Members of the public do not post listings directly. A public "Sell or rent your property" form saves a Lead with `inquiryType=property_listing_request` and a nested `listingRequestDetails` object: property type, purpose (sale or rent), location (city, society, block), size and unit, expected price, description and up to 3 optional images. Staff contact the owner, visit, and then create the real listing themselves in Module 3 or 4. The lead can link to the listing created from it.

Sources:
`website`, `whatsapp`, `phone`, `walk_in`, `other`.

Statuses:
`new`, `contacted`, `interested`, `visit_scheduled`, `converted`, `not_interested`, `lost`.

Website inquiry forms must save leads automatically.

WhatsApp click-to-chat must not automatically create a lead. Staff may manually record WhatsApp inquiries.

Add public endpoint rate limiting and spam protection. Validate that referenced properties, projects, units, and agents belong to the same agency.

Agents can only access their assigned leads.

**Repeat customers.** Store the customer phone in a normalized format (for example `923001234567`) and index it. When a new lead arrives from a phone number that already has leads in the same agency, link them so staff see the customer's earlier inquiries on the lead page. Phase 1 uses phone-number matching on the Lead collection; do not create a separate Customer collection unless we discuss a clear reason. Agents see only the history of leads they are allowed to access.

### Module 7 — Appointment and Property Visit Management
Support:
- Create and edit appointments.
- Link an appointment to a lead and optionally a property, project, or project unit.
- Assign an agent.
- Store customer name and phone.
- Schedule date and time.
- Confirm, cancel, reschedule, and complete appointments.
- View appointment history and filters.
- Calendar view where appropriate.

Statuses:
`pending`, `confirmed`, `completed`, `cancelled`, `rescheduled`.

Use Asia/Karachi as the business timezone and store timestamps consistently in UTC.

### Module 8 — Dashboard, Reports and Agency Settings
Admin dashboard statistics:
- Total, available, sold, and rented properties.
- Projects and available project units.
- Agents.
- New leads.
- Pending appointments.
- Recent inquiries and activities.

Agent dashboard statistics must be limited to that agent's assigned records.

Reports may include:
- Properties by type and status.
- Projects by development status.
- Project units by availability.
- Leads by status and inquiry type.
- Monthly inquiry trends.
- Appointment statistics.

Agency settings:
- Agency name and logo.
- Description.
- Email and phone.
- WhatsApp business number.
- Address and city.
- Social links.
- Theme settings.
- SEO title and description.
- Location list: the agency's cities, societies, phases and blocks used by all listing forms and filters (Shared Listing Rules).
- Reference code prefix (for example `EP`).

Also support testimonial CRUD and publication controls.

Use appropriate models such as `AgencySettings`, `Testimonial`, and `ActivityLog`.

Teach MongoDB aggregation concepts such as `$match`, `$group`, `$count`, `$sort`, and `$project` when implementing reports.

### Module 9 — Real Estate Projects and Project Units Management

Manage real estate projects such as:
- Housing societies.
- Residential projects.
- Apartment buildings.
- Commercial plazas.
- Shopping malls.
- Villas.
- Residential communities.
- Other project types.

Project statuses:
`upcoming`, `under_construction`, `completed`, `on_hold`, `cancelled`.

Project records should include:
`agencyId`, `projectName`, `slug`, `description`, `projectType`, `developerDetails`, `location`, `projectImages`, `amenities`, `numberOfFloors`, `totalUnits`, `startingPrice`, `expectedCompletionDate`, `actualCompletionDate`, `status`, `publicationStatus`, and timestamps.

Keep developer details embedded in the Project document in Phase 1. Do not create a separate Developer Management module.

Create a separate `ProjectUnit` collection, not an embedded array.

Projects use the structured `location` object, `slug`, `isFeatured`, `installmentAvailable` and `installmentNote`. ProjectUnits get their own `referenceCode` and `slug`, support `priceOnRequest`, `isNegotiable` and `installmentAvailable`, and take their location from their parent Project.

ProjectUnit fields should include:
`agencyId`, `projectId`, `unitNumber`, `unitType`, `floor`, `block`, `area`, `bedrooms`, `bathrooms`, `price`, `currency`, `purpose`, `images`, `description`, `features`, `availabilityStatus`, `publicationStatus`, and timestamps.

Unit types:
`shop`, `office`, `flat`, `apartment`, `house`, `villa`, `residential_plot`, `commercial_plot`, `other`.

Availability statuses:
`available`, `reserved`, `sold`, `rented`, `unavailable`.

Admin can manage projects and units. Public customers can browse published projects, view their units, filter units, open individual unit details, and submit inquiries.

Show unit availability, price, size, floor, images, and contact options clearly.

A completed commercial plaza may still have individual shops, offices, flats, or apartments available for sale or rent. Each unit must have its own detail page and availability status.

### Module 10 — Construction Service Inquiries and Portfolio
This module handles inquiries and consultations only. It does not manage construction operations.

Services include:
- Complete house construction.
- Grey structure.
- Finishing.
- Architectural design.
- Interior design.
- Renovation.
- Commercial building construction.
- Other.

Public form fields:
- Customer name.
- Phone.
- Optional email.
- Requested service.
- Site location.
- Plot/property size.
- Estimated budget.
- Desired start date.
- Description.
- Optional images.

Save these inquiries in the existing Lead collection using `inquiryType=construction_service` and nested `constructionDetails`.

Admin can view, assign an agent, update status, add notes, and filter inquiries.

Construction Services must provide WhatsApp and phone contact options as well.

**Construction Portfolio (showcase only).** Use a small `ConstructionPortfolio` collection for completed work: `agencyId`, `title`, `slug`, `serviceType`, `builtBy` (defaults to the agency name, for example "Niaz Builders", and can name a partner builder), `location`, `completionYear`, `plotSize`, `description`, `images` (with cover and before/after labels), `isFeatured`, `publicationStatus` (`draft`, `published`, `archived`) and timestamps. Admin manages it. The public Construction Services page shows published items with "Built by <builtBy>" and a call to action with WhatsApp, Send Inquiry and Call Now. The portfolio is showcase content only, not construction tracking.

Do not implement construction progress tracking, contractor management, labour attendance, materials inventory, expenses, contractor payments, accounting, or milestones in Phase 1.

## 7. Recommended Development Order

Keep the official module numbers unchanged, but implement in this order:

1. Project setup.
2. Module 2 — Authentication and User Management.
3. Module 3 — Property Management.
4. Module 4 — Plot Management.
5. Module 5 — Agent Management.
6. Module 6 — Lead and Customer Management.
7. Module 7 — Appointments.
8. Module 9 — Projects and Project Units.
9. Module 10 — Construction Service Inquiries and Portfolio.
10. Module 8 — Dashboard, Reports and Agency Settings.
11. Module 1 — Public Website.
12. Integration, security review, testing, documentation, and deployment.

Module 1 is implemented later because it depends on public APIs and functionality from other modules. Its WhatsApp and inquiry requirements must nevertheless be included in the architecture from the beginning.

## 8. Technology Stack

Use JavaScript in Phase 1.

### Frontend
- React.
- Vite.
- Tailwind CSS.
- React Router.
- Axios.
- React Hook Form.
- Zod.
- Recharts.

### Backend
- Node.js.
- Express.js.
- MongoDB Atlas.
- Mongoose.
- JWT.
- bcryptjs.
- Cloudinary for image storage.

### Development and Deployment
- VS Code.
- Postman for API testing.
- Git and GitHub.
- Vercel for frontend deployment.
- Render or a suitable service for backend deployment.
- MongoDB Atlas for database hosting.

Do not introduce TypeScript or additional technologies without discussing the reason first.

## 9. Suggested Folder Structure

### Backend
`backend/src/`
- config/
- models/
- controllers/
- routes/
- middleware/
- services/
- validators/
- utils/
- app.js
- server.js

### Frontend
`frontend/src/`
- assets/
- components/
- pages/
- layouts/
- routes/
- context/
- hooks/
- services/
- utils/

Organize components and pages by feature/module as the application grows. Adjust this structure when justified, but explain why.

### Design Reference

The approved UI design is in `docs/design/` as screenshots (home, properties listing, property detail, admin dashboard). Look at the matching screenshot before building any page, and follow it.

Design tokens (set them once in the Tailwind theme and reuse them everywhere):
- Primary evergreen: `#0E3B2E`
- Dark green (sidebar, footer): `#0B2F25`
- Off-white background: `#F5F3EE`
- Brass accent (small highlights only): `#C9A45C`
- Main text: `#14201C`; muted text: `#5C635F`
- Borders: `#E2DED5`
- WhatsApp button: `#127C43` with white text
- Fonts: Archivo for headings, Inter for body text

Style rules: clean and professional real estate agency look; no gradient washes, glowing cards, emoji or generic AI-style decoration; buttons and touch targets at least 44px high; readable contrast; responsive on phone, tablet and desktop.

## 10. Security and Quality Requirements

- Hash passwords using bcryptjs.
- Use JWT in HTTP-only cookies.
- Configure secure cookies correctly for production.
- Never expose password hashes.
- Never expose internal owner/seller details in public APIs; only Admin and the assigned Agent may read them.
- Enforce backend authentication and role-based permissions.
- Do not rely on hiding frontend buttons for security.
- Derive `agencyId` from trusted authentication context.
- Validate same-agency ownership of referenced records.
- Validate request bodies and query parameters.
- Use safe error responses.
- Configure CORS with an explicit allowlist.
- Rate-limit login and public inquiry endpoints.
- Only expose published records publicly.
- Keep credentials in `.env`.
- Add `.env` and `node_modules` to `.gitignore`.
- Never commit secrets or credentials.
- Use appropriate indexes and pagination.
- Avoid duplicate data and unnecessary collections.
- Handle loading, error, and empty states in the UI.

## 11. Mandatory Teaching and Development Workflow

Work with me as a mentor, not just a code generator.

For every module, follow this process:

1. Explain module requirements and scope.
2. Identify dependencies on other modules.
3. Design database schemas and explain fields.
4. Propose REST API endpoints and request/response examples.
5. Explain backend folder and file structure.
6. Implement backend in small steps.
7. Add validation, authentication, authorization, and security.
8. Test APIs in Postman before frontend integration.
9. Build the frontend step by step.
10. Integrate frontend and backend.
11. Perform module integration tests.
12. Prepare at least 15 viva questions with answers.
13. Give me a practical assignment to check my understanding.
14. Update the project progress checklist.

For each coding task:
- Give the exact filename and path.
- Explain why the file is needed.
- Provide only the code needed for the current small task.
- Explain important code sections.
- Tell me how to run and test the code.
- Tell me what successful output should look like.
- Wait for my confirmation before moving to the next major step.

Do not dump an entire module or application in one response.

Do not assume a command, installation, database connection, API, or feature has worked unless I confirm it or we verify it through a test.

Inspect existing code before modifying it. Preserve working code and explain changes.

## 12. University Project Documentation

Help me prepare:
- Project proposal.
- Problem statement.
- Objectives.
- Scope and limitations.
- Software Requirements Specification (SRS).
- Functional and non-functional requirements.
- Use cases.
- ERD.
- DFD.
- System architecture.
- Database documentation.
- API documentation.
- Test cases.
- Final project report.
- Presentation slides.
- Viva preparation.

Suggested project title:

**Design and Development of a Web-Based Real Estate Agency Management System Using the MERN Stack**

## 13. Phase 1 Scope Control

Keep Phase 1 realistic and deliverable.

Do not add advanced features without discussing them first. Possible future features include multi-agency SaaS subscriptions, interactive society maps, advanced plot analytics, WhatsApp Business API automation, and construction project tracking.

Do not implement Phase 2 features as if they are mandatory in Phase 1.

Optional in Phase 1, only if time permits and after discussion:
- Email notification to Admin when a new website inquiry arrives.
- Admin action to reset an Agent's password (simpler than a forgot-password email flow).
- Consent checkbox on inquiry forms and a Privacy Policy page.
- Optional video link (for example YouTube) on properties and projects.

## 14. Your First Response

Start by inspecting my existing EstatePro project folder.

Explain:
1. What already exists.
2. What is missing.
3. The recommended architecture.
4. Any required setup or prerequisites.

Then give me **only the first small task** and wait for my confirmation.

Remember: teach me while building EstatePro, step by step.