# Module 9 — Real Estate Projects and Project Units: Viva Questions

**1. What is the difference between a Project and a ProjectUnit?**
A Project is the whole development, for example a commercial plaza, with its name, developer, location, photos, amenities and dates. A ProjectUnit is one thing a customer can buy or rent inside it, such as shop G-01 or flat 4B. Each unit has its own price, size, floor, availability, EP reference code and detail page.

**2. Why did we put units in a separate collection instead of an array inside the Project document?**
- **Size.** A plaza can have hundreds of units, and a MongoDB document has a 16 MB limit. Big arrays also make every project read slow.
- **Own life.** Each unit has its own page, slug, reference code, agent, photos, leads and visits. Leads and appointments must point at one unit by its `_id`, and that is easy when the unit is its own document.
- **Filtering and paging.** "Available shops on the ground floor, page 2" is a normal indexed query on a collection. On an embedded array it is awkward.
- **Safe updates.** Two staff members editing two different units never overwrite each other's project document.

Embedding is better for small data that is always read together with its parent and has no life of its own. That is why `developerDetails` stays embedded in the Project.

**3. What is a one-to-many relationship, and how is it stored here?**
One project has many units, and each unit belongs to exactly one project. We store the link on the "many" side: every ProjectUnit has `projectId`, a reference to the Project. To get a project's units we query `ProjectUnit.find({ agencyId, projectId })`, which uses the index `{ agencyId, projectId, ... }`. To show the project with a unit, we use `populate("projectId")`.

**4. Why is the link stored on the unit (`projectId`) and not as a list of unit ids on the project?**
A list on the project would grow without limit and would have to be updated on every add or delete. With `projectId` on the unit, adding a unit is one insert and the project document never changes.

**5. How do we show "12 available / 40 units" without storing counters?**
With an aggregation pipeline (`unitCountsFor`):
- `$match` keeps the units of the given projects (and, for the website, only published ones).
- `$group` by `projectId` makes one row per project, using `$sum: 1` for the total and `$sum: { $cond: [{ $eq: ["$availabilityStatus", "available"] }, 1, 0] }` for each status.
- `$min` of the price gives "From PKR …".

One database round trip counts all the projects on the page.

**6. Why count with aggregation instead of keeping a `availableUnits` counter on the project?**
A stored counter must be updated on every add, bulk add, delete, status change and archive. If one place forgets, the number is wrong forever (this is called "drift"). Counting is always correct, and with the right index it is fast enough for our size. If the agency ever gets very large, we could cache the counts later.

**7. How does "Add many units" work?**
The Admin enters a prefix, a from/to range and digits, for example `G-`, 1 to 20, 2 digits, which gives G-01 … G-20. The shared details are type, floor, size and price. The server:
1. Builds the 20 unit numbers.
2. Checks whether any already exist. If yes, it answers 409 and creates nothing.
3. Reserves 20 EP codes in one atomic `$inc` of the counter.
4. Saves all units with one `insertMany`.

All units start as drafts, so the Admin checks them before publishing.

**8. What is `insertMany`, and why is it better than calling `create` 20 times?**
`insertMany` sends all documents to MongoDB in one command, so there is one network round trip instead of 20, which is much faster. Mongoose still validates every document first. With `ordered: true` it stops at the first problem. Our pre-check for duplicates means that in normal use either all units are created or none.

**9. How are EP reference codes kept unique when 20 units are added at once?**
The agency has one counter document. `findOneAndUpdate` with `$inc: { seq: 20 }` is atomic: MongoDB increases it in one step, so two Admins adding units at the same moment get different code ranges. The unique index `{ agencyId, referenceCode }` is the final safety net.

**10. Why does "G-2" sort before "G-10"?**
Normal text sorting compares character by character, so "G-10" < "G-2" because "1" < "2". We sort with a collation `{ locale: "en", numericOrdering: true }`, which compares the number parts as numbers. MongoDB does this in the query, so it also works with pagination.

**11. What happens to the units when a project is archived? Why?**
This was the student's decision ("archive together"): all units are archived in the same request (`updateMany`), and the response says how many were archived. A unit of a hidden project must never be visible on the website. Moving the project back to draft does not republish units: the Admin publishes again only the ones that are still for sale. Leads, visits and history are kept.

**12. When can a project or unit be deleted?**
Only if it was never published (`publishedAt` is empty) and no leads or visits point to it. Deleting a project also deletes its units and their photos. Anything a customer may have seen or asked about is archived instead, so the records stay correct.

**13. How do we prove a unit can't be attached to another agency's project?**
The server finds the project with `{ _id: req.params.id, agencyId: req.user.agencyId }`. The `agencyId` comes from the login cookie, never from the request body. If the project belongs to another agency, the query finds nothing and the answer is 404. Our API test created a second agency and showed that adding a unit, bulk adding, reading units, sending an inquiry with that agency's EP code, and recording a staff lead for its unit all return 404.

**14. What does the public API hide, and how?**
It returns only published projects, and only published units whose project is also published. Drafts and archived records give 404. Each response is built by an allowlist DTO (we pick the fields to send), so internal fields never leave the server: the developer's phone, `createdBy` / `updatedBy`, `agencyId`, and agent details beyond name and phone. Adding a new internal field later cannot leak by accident.

**15. How do the project and unit pages connect in the dashboard?**
- Projects list → `/admin/projects/:id`: the project page shows the project facts and loads its units with `GET /api/projects/:id/units`.
- Clicking a unit opens `/admin/units/:id`. That page loads the unit with its project populated, so it can link back to the project and show the location (a unit takes its location from the project).
- "+ Add unit" opens `/admin/projects/:projectId/units/new`, and the `projectId` in the URL tells the form which project to use.
- An agent uses `/agent/units`, which shows only units assigned to them.
- A lead about a unit links to the unit page.

**16. What can an Agent do with a unit, and where is it enforced?**
An Agent sees only units assigned to them (`unitScope` adds `assignedAgent: user._id`; any other unit gives 404). They can change only `availabilityStatus` and `description`. The `rejectAgentUnitFields` middleware answers 403 for any other field. The dashboard also hides the other buttons, but that is only for convenience: security is on the server.

---

## Practical assignment

1. Log in as Admin and create a project "My Test Plaza" (commercial plaza, Taxila / HMC Road, description of at least 20 characters). Save it as a draft.
2. On the project page, use **Add many units** to add shops `S-1` to `S-8` on the ground floor, 150 sq ft, PKR 3,500,000. Check that the chips show "Available 8".
3. Try **Add many units** again with `S-5` to `S-10`. Write down the error, and check that no new units were created. Explain why this is good.
4. Add one flat `A-1` on the 1st floor with the unit form, and assign it to an agent.
5. Add a photo to the project, publish the project, and then publish flat A-1. Open `GET /api/public/projects/<slug>/units` in Postman. How many units do you see, and why not 9?
6. Log in as the agent. Change A-1 to "Reserved". Then, in Postman as the agent, try `PATCH /api/units/<id>` with `{ "price": 1 }`. What status code do you get?
7. In MongoDB Compass, run this aggregation on `projectunits` and compare the result with the dashboard numbers:
   `[{ $match: { projectId: ObjectId("<id>") } }, { $group: { _id: "$availabilityStatus", count: { $sum: 1 } } }]`
8. Archive the project. How many units does the message say were archived? Is A-1 still reachable on the public API?
9. Write 5–6 lines: when would you embed data in a document, and when would you use a separate collection? Use Project/ProjectUnit and `developerDetails` as your examples.
10. Clean up: the project was published, so it can't be deleted. Leave it archived.
