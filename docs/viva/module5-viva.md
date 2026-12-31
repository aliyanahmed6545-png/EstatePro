# Module 5 — Agent Management: Viva Questions and Practical Assignment

## What was built (short summary)

- **No Agent collection.** Agents are `User` records with `role: "agent"`. Their public details live in a sub-object, `agentProfile`:
  - `slug`, `designation`, `bio`
  - `specialties[]`, `areasCovered[]`
  - `whatsappNumber`, `showPhone`, `showEmail`
  - `publicationStatus` (`draft` / `published` / `archived`)
- **Admin API** — `/api/agents`:
  - list, with filters (search, status, area, website status) and listing counts
  - create, get, edit
  - activate / deactivate, with a choice about the agent's listings
  - upload / remove photo (Cloudinary)
- **Bulk assign** — `PATCH /api/properties/bulk-assign`: many listings to one agent, in one command (`updateMany`).
- **Agent self-service** — `/api/agents/me`:
  - view and edit their own public profile (whitelisted fields only)
  - upload their own photo
  - `GET /api/agents/me/properties`
- **Public API** — `/api/public/agents` and `/api/public/agents/:slug`: published profiles of active agents only, safe fields only.
- **Deactivation rule:**
  - An agent who still has listings can't be deactivated until the Admin chooses: move the listings to another active agent, or leave them unassigned.
  - The same rule applies on the Users page.
  - An agent with listings also can't be turned into an Admin.
- **Screens:**
  - Agents list: cards on phones, a table on tablets and computers.
  - Add/Edit agent form, with a photo.
  - Agent detail page with tabs: Profile, Listings, Leads, Appointments.
  - Bulk "Assign to" bar on the Properties and Plots lists.
  - "Public profile" section on the agent's My profile page.
  - Every page tested on 9 screen sizes, from 320 px to 1366 px.

---

## 15 viva questions with answers

**1. Why did you not create a separate Agent collection?**
An agent is a person who logs in, so they already need a User record: email, password hash, role and active status. A second collection would duplicate the name, email and phone, and the two copies could drift apart. It would also need extra joins and two places to deactivate someone. CLAUDE.md also requires agents to be User records with the Agent role.

**2. Why is `agentProfile` a sub-object (embedding) and not a separate collection (referencing)?**
Embed data when it belongs to exactly one parent, is small, and is almost always read together with that parent. The agent profile meets all three. Reference data when it is shared by many documents, grows without limit, or is read on its own. Properties are the opposite case: a property *references* its agent through `assignedAgent`, because one agent has many properties and properties are listed on their own.

**3. What is `populate()` and where do you use it?**
`populate("assignedAgent", "name")` replaces the stored ObjectId with the referenced user's chosen fields. Mongoose does this with a second query. The property list uses it to show agent names. The public property page uses it with an allowlist of fields (name, photo, slug), so private agent data is never loaded for the website.

**4. Explain the `updateMany` used in bulk assign.**
`Property.updateMany({ _id: { $in: ids }, agencyId }, { $set: { assignedAgent, updatedBy } })` sends **one** command that changes every matching document. Loading and saving each property separately would take N round trips. Before running it, we count the matches. If any id is unknown, or belongs to another agency, the request fails with 404 and nothing changes ("all or nothing").

**5. How do you stop an agent from changing their own role or `isActive` through `PATCH /api/agents/me`?**
- **Field whitelisting.** The Zod schema for that route lists only `bio`, `specialties`, `areasCovered`, `whatsappNumber`, `showPhone` and `showEmail`.
- **`.strict()`.** Any other key (`role`, `isActive`, `email`, `publicationStatus`, `designation`) makes the request fail with 400 instead of being silently ignored. This is tested.
- **The controller copies only validated keys.** So even a new model field can't be changed by accident.

**6. What happens when an Admin deactivates an agent who still has listings?**
The first request, without `reassignTo`, gets a 409 that says how many listings the agent has, and nothing changes. The Admin then sends one of two choices:
- `reassignTo: "<agentId>"`: the listings move to that agent, who must be active, an agent, and in the same agency.
- `reassignTo: null`: the listings become unassigned.

The listings are moved with `updateMany`, then the agent is set inactive. Because `requireAuth` checks `isActive` on every request, the agent's session stops working at once.

**7. How do you prevent assigning listings to an inactive agent or an agent from another agency?**
One shared function, `resolveActiveAgent`, runs `User.exists({ _id, agencyId: req.agencyId, role: "agent", isActive: true })`. The `agencyId` comes from the logged-in Admin, never from the request body. A user of another agency, an admin or an inactive agent doesn't match, so the request gets a 400. Single assign, bulk assign, create and deactivate-with-reassign all use this same function.

**8. Why does `/me` have to be declared before `/:id` in the router?**
Express checks routes from top to bottom. If `/:id` came first, a request to `/api/agents/me` would match it with `id = "me"`, and the Admin-only handler would answer. The same applies to `/bulk-assign` before `/:id` in the property routes.

**9. What does the public agent API return, and how do you make sure nothing private leaks?**
`toPublicAgent` builds a **new** object with only these fields: name, slug, photo URL, designation, bio, specialties, areas and WhatsApp. Phone and email are included only if `showPhone` / `showEmail` are on. This is an allowlist: `_id`, `agencyId`, `passwordHash`, `isActive`, `lastLoginAt` and the Cloudinary `publicId` can never appear, even if new fields are added to User later. The query also requires `role: "agent"`, `isActive: true` and `publicationStatus: "published"`.

**10. How are the listing counts on the Agents list calculated?**
With one aggregation for the whole page:
- `$match` keeps this agency's properties whose `assignedAgent` is one of the agents on the page.
- `$group` by `assignedAgent` counts `total`, plus `plots` and `available` using `$cond`.

One query for 20 agents, instead of 20 separate `countDocuments` calls (the "N+1 query" problem).

**11. How is the agent's public slug made unique?**
A `pre("validate")` hook builds it from the name plus the last 6 characters of the user's `_id`, for example `ali-khan-3f9a2c`. Two agents with the same name therefore get different slugs. A unique **partial** index on `{ agencyId, "agentProfile.slug" }` enforces it in the database. "Partial" means admins, who have no slug, don't clash with each other.

**12. Why do you check the image's first bytes when an avatar is uploaded?**
The browser sends a "type" (MIME type) that anyone can fake: a text file can claim to be `image/png`. The "magic numbers" at the start of the file reveal its real format (JPG `FF D8 FF`, PNG `89 50 4E 47…`, WebP `RIFF…WEBP`). A fake image gets a 400 and is never uploaded. This is tested.

**13. What happens to the old photo on Cloudinary when an agent changes their photo?**
The new photo is uploaded first and saved on the user. Only then is the old `publicId` deleted from Cloudinary. If saving the user fails, the *new* upload is deleted instead. Either way, no unused images are left behind, which matters on a free storage plan.

**14. An agent calls `/api/agents/me/properties?assignedAgent=<another agent's id>`. What do they get?**
Only their own listings. The `forceOwnListings` middleware overwrites `assignedAgent` with the caller's own id. The property `accessScope` also always adds `assignedAgent: req.user._id` for agents. Hiding a filter in the frontend is not security; the backend enforces it.

**15. How did you make the new pages work on every phone size?**
- **Lists:** cards below 768 px (`md:hidden`) and a table from 768 px (`hidden md:block`).
- **Agent detail tabs:** they scroll sideways on very small phones instead of wrapping.
- **The bulk "Assign to" bar:** sticky at the bottom and wraps onto two lines.
- **Touch targets:** every tap target, including the chip "×" buttons, is at least 44 px.
- **Tested automatically** on 9 widths (320, 360, 375, 390, 412, 430, 768, 1024, 1366 px). The test checks for sideways scrolling, tap-target size, and cards versus table.

---

## Practical assignment

Do these in the browser and Postman yourself. Write down what you see.

1. **Add an agent.** Admin → Agents → **+ Add agent**:
   - Fill in name, email, password, a photo, a job title, 2 specialties and 2 areas.
   - Set Website to **published**.
   - Open the agent's page and check the photo and badges.
2. **Bulk assign.** Properties → tick 2 listings → **Assign to** your new agent. Then open the agent's **Listings** tab: both should be there.
3. **Agent self-edit.** Log in as the agent (use a different browser or a private window) → My profile → Public profile:
   - Change the "About you" text and save.
   - Try to find a way to change the job title. You shouldn't be able to.
4. **Security test in Postman.** Logged in as the agent, send `PATCH {{baseUrl}}/agents/me` with body `{ "role": "admin" }`. Write down the status code and explain why.
5. **Public API.** `GET {{baseUrl}}/public/agents`. Check that no email is shown (unless you ticked "Show email"), and that there is no `_id` and no `passwordHash`.
6. **Deactivate rule.** Deactivate the agent from their page:
   - Read the warning about their listings.
   - Move the listings to another agent.
   - Check that the agent has disappeared from `/public/agents`.
7. **Phone check.** Press F12 → Ctrl+Shift+M → choose "iPhone SE". Open Agents, an agent's page and the Properties list with one listing ticked. Nothing should need sideways scrolling.
8. **Explain in your own words** (3–4 lines): why `agentProfile` is embedded but `assignedAgent` is a reference.
