# Module 8 — Dashboard, Reports and Agency Settings: Viva Questions

## Part A — What was built (short tour)

| Piece | File(s) | What it does |
|---|---|---|
| AgencySettings (extended) | `backend/src/models/AgencySettings.js` | One document per agency: name, construction brand, description, logo, email, phone, WhatsApp (normalized), address, city, social links, theme colours, SEO, locations |
| Testimonial | `models/Testimonial.js`, `controllers/testimonialController.js` | Customer reviews with draft / published / archived and display order |
| ActivityLog | `models/ActivityLog.js`, `services/activityService.js` | "Who did what, when" — written automatically by the `track()` / `audit()` middleware |
| Dashboards + reports | `services/dashboardService.js`, `controllers/dashboardController.js` | Every number comes from MongoDB aggregation pipelines |
| Karachi time helpers | `utils/pkTime.js` | Day / month boundaries in Asia/Karachi (UTC+5) |
| Public endpoints | `GET /api/public/settings`, `GET /api/public/testimonials` | Allowlisted, safe fields only |
| Frontend | `AdminDashboardPage`, `AgentDashboardPage`, `ReportsPage`, `SettingsPage` (4 tabs), `TestimonialsPage`, `ActivityLogPage`, `components/dashboard/DashboardParts.jsx` | KPI cards, Recharts column charts, HTML bar lists, table views |

---

## Part B — 18 viva questions with answers

**1. Why is there only ONE AgencySettings document per agency, and how is that enforced?**
Settings describe the agency as a whole (its name, phone, WhatsApp number), so there must be exactly one. `agencyId` has `unique: true`, so MongoDB refuses a second document. `getSettingsDoc()` uses `findOneAndUpdate(..., { upsert: true })`: it creates the document the first time and returns the same one after that.

**2. Why are phone and WhatsApp numbers stored as `923001234567` instead of the way the Admin typed them?**
A WhatsApp click-to-chat link must be `https://wa.me/923001234567` (country code, no `+`, no spaces, no leading 0), and a call link must be `tel:+923001234567`. If we normalize once when saving, every part of the website can build the link directly. The form shows the number back in a friendly format (`0300 1234567`) using `formatPhone()`.

**3. What is the difference between `GET /api/settings` and `GET /api/public/settings`?**
`/api/settings` is Admin-only and returns the full document, including internal fields like `updatedBy` and the logo's Cloudinary `publicId`. `/api/public/settings` needs no login, so `toPublicSettings()` builds a new object from an **allowlist** (name, logo URL, contact details, social links, theme, SEO). Nothing is sent unless we choose it, so a field added to the model later cannot leak by accident.

**4. Why are social links accepted only if they start with `https://`?**
They are shown as links on the public website. A value like `javascript:alert(1)` would run code when a visitor clicks it (an XSS attack). Plain `http://` is also refused because modern sites use https. The rule is checked twice: in the Zod validator on the backend (the real protection) and in the form (to help the user).

**5. Explain an aggregation pipeline using `$match` and `$group` from this module.**
```js
Property.aggregate([
  { $match: { agencyId, publicationStatus: { $ne: "archived" } } },
  { $group: { _id: "$availabilityStatus", count: { $sum: 1 } } },
]);
// → [{ _id: "available", count: 12 }, { _id: "sold", count: 4 }, …]
```
`$match` keeps only this agency's non-archived properties. It comes first so MongoDB can use the `agencyId` index and send fewer documents to later stages. `$group` makes one bucket per availability value; `$sum: 1` adds 1 for every document, which counts them.

**6. What does `$count` do, and how is it different from `countDocuments()`?**
`$count: "n"` is a pipeline stage that outputs one document `{ n: <number> }` with how many documents reached that stage. `countDocuments()` is a separate query. Inside a `$facet` we use `$count`, because all the counts then come from the same pipeline in one database round trip.

**7. What is `$facet` and why did we use it for the dashboard?**
`$facet` runs several sub-pipelines over the same matched documents in parallel and returns one document with one array per sub-pipeline. For leads we need counts by status, new-and-unassigned, construction inquiries this month, and the monthly trend. With `$facet` that is **one** query on the Lead collection instead of four.

**8. Where did we use `$lookup`, and what does it do?**
In the "Leads per agent" report. After `$group` by `assignedAgent`, each row has only an agent id. `$lookup` joins the `users` collection (`localField: "_id"`, `foreignField: "_id"`) to fetch the agent's name. The inner `pipeline: [{ $project: { name: 1 } }]` brings only the name, never the password hash or other fields. `$ifNull` names the `null` group "Not assigned".

**9. What do `$sort` and `$project` do in our pipelines?**
`$sort: { total: -1 }` puts the busiest agent or type first. `$project` shapes the output: it removes `_id`, renames fields (`agentId: "$_id"`), and computes new ones (for example `statuses: { $arrayToObject: "$statuses" }` turns `[{k:"sold", v:3}]` into `{ sold: 3 }`).

**10. How does "Inquiries per month" group by month in Pakistan time, not UTC?**
```js
{ $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: "Asia/Karachi" } }, count: { $sum: 1 } } }
```
MongoDB stores `createdAt` in UTC. A lead at 01:00 on 1 December in Karachi is 20:00 on 30 November in UTC. Without `timezone` it would count as November. With `timezone: "Asia/Karachi"` it correctly counts as December. The API test proves this with a lead at exactly that moment.

**11. Months with no leads do not appear in a `$group` result. How do we still show them as 0?**
`$group` only makes buckets for values that exist. After the query, `fillMonths()` builds the full list of months between "from" and "to" (`monthsBetween`) and puts `count: 0` where the database had no row. A chart with a missing month would mislead the reader.

**12. How does the date-range filter on Reports work, and why is the end exclusive?**
The page sends `?from=2026-07-01&to=2026-12-11` (Karachi calendar days). The server converts them with `new Date("2026-07-01T00:00:00+05:00")`, and the end becomes the *start of the next day*. The query is then `createdAt >= start AND createdAt < end`. With an exclusive end, a lead at 23:59:59 on the last day is still included, and no lead is counted in two ranges. Pakistan has no daylight saving, so the fixed `+05:00` offset is always correct.

**13. How do we prove an Agent's dashboard never includes other agents' records?**
`GET /api/dashboard/agent` takes the agent id from `req.user._id` (the login cookie), never from the request. Every query in `agentDashboard()` includes `assignedAgent: agentId`. The API test seeds data for two agents and checks that agent 1's JSON contains none of agent 2's leads, visits or properties, and no unassigned leads. A query like `?agentId=<agent 2>` is ignored. An Admin calling the agent dashboard, or an Agent calling the admin dashboard, reports, activity log, settings or testimonials, gets 403.

**14. How is the activity log written without repeating code in every controller?**
`services/activityService.js` has `logActivity()`, which writes one row and **never throws**: a logging failure must not break the real action. The `track()` / `audit()` middleware wraps `res.json`. When the controller sends a 2xx response, it builds a readable summary from the response (for example "Published EP-1042 · 10 Marla house — now published") and logs it. Routes just add one word:
```js
router.patch("/:id/publication", adminOnly, track("publish", "property", "property", tails.publication), validate(...), updatePublication);
```
A failed request (400/403/404) is not logged, because nothing changed.

**15. Why does an ActivityLog row store `actorName` as well as `actor`?**
`actor` is a reference (ObjectId). If the user is deleted later, the reference points nowhere, but the history must still say who did it. Copying the name at the moment of the action keeps the log readable. The log is append-only: rows are never edited.

**16. How does the frontend turn the API data into a Recharts chart?**
The API already returns an array of objects, for example `[{ month: "2026-12", label: "Dec 2026", count: 6 }]`. Recharts needs exactly that: `<BarChart data={array}>`, `<XAxis dataKey="label" />` for the names under the columns, and `<Bar dataKey="count" />` for the heights. `ResponsiveContainer` makes the chart fit any screen width. No numbers are calculated in React; the page only displays what MongoDB counted. Each chart also has "Show as table" for exact values and screen readers.

**17. Why are inventory reports (properties, projects, units) not filtered by the date range, while leads and appointments are?**
Stock is a snapshot: "how many properties are sold *today*". Filtering properties by creation date would hide old listings that are still for sale. Leads and visits are events that happen at a time, so "how many leads came in July–December" makes sense. The Reports page labels the stock section "Stock today" so the reader is not misled.

**18. What caching could we add if the dashboard became slow, and why didn't we add it yet?**
Options:
- A short in-memory cache per agency (for example 30–60 seconds) for `/dashboard/admin`.
- Pre-computed daily summaries for old months, which never change.
- An HTTP `Cache-Control: private, max-age=30` header.

We didn't add one yet because the queries are fast: they are indexed on `agencyId` and use one `$facet` per collection. A cache would also show stale numbers right after a staff action. The cost of a cache is invalidation: knowing when to throw the old value away. Add it only when real measurements show a need.

---

## Part C — Practical assignment

**Task: "Leads by source this month" card on the Admin dashboard.**

1. **Backend:** in `adminDashboard()` (`backend/src/services/dashboardService.js`), add a new sub-pipeline inside the existing Lead `$facet`:
   - `$match` leads created since `monthStart`
   - `$group` by `source`
   Return it as `leads.bySourceThisMonth` with every source present (use `toCounts(rows, LEAD_SOURCES)`).
2. **Postman:** call `GET /api/dashboard/admin` as Admin and confirm the new object. Call it as an Agent and confirm you get **403**.
3. **Frontend:** in `AdminDashboardPage.jsx`, add a `Card` titled "Leads by source (this month)" that uses `<BarList>` with `SOURCE_LABELS` from `utils/lead.js`.
4. **Test it yourself:** record one manual lead with source "WhatsApp". Check that the WhatsApp bar goes up by 1.
5. **Check on a phone width (360px):** no sideways scrolling.
6. **Explain in your own words:** why did you put the new pipeline inside the existing `$facet` instead of writing a new `Lead.aggregate()` call?

**Done when:** the card shows real numbers, the Agent still gets 403, and you can answer question 6.
