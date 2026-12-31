# Module 3 — Property Management: Viva Questions and Assignment

## 15 viva questions with answers

**1. What does Module 3 do?**
Agency staff use it to manage independent property listings: houses, house portions, apartments, flats, shops, offices and commercial buildings, for sale or rent. Admin creates and publishes listings. The assigned Agent updates the status, details, photos and owner notes. The public website shows only published listings.

**2. Why is there no separate Plot collection?**
CLAUDE.md says standalone plots use the same `Property` collection, with an extra `plotDetails` object (Module 4). One collection means one reference-code system, one search and one set of public APIs, with no duplicate data.

**3. How is the reference code (EP-1001) generated, and why not use `countDocuments() + 1`?**
A `Counter` document is increased with `findOneAndUpdate({ $inc: { seq: 1 } }, { upsert: true })`. MongoDB does this atomically, so two Admins saving at the same moment still get different numbers. With `countDocuments() + 1`, both could read the same count and get the same code. Deleting a listing would also cause a number to be reused. One counter is shared by properties, plots and project units, so every code is unique.

**4. What is a slug, and why is it never changed?**
A slug is a URL-friendly name, for example `5-marla-house-taxila-gardens-ep-1001`, used in public links. It includes the reference code, so it is always unique. It is `immutable` because links already shared on WhatsApp or found by Google must keep working after the title is edited.

**5. How do you keep owner/seller details private?**
There are three layers:
1. In the model, `ownerDetails` has `select: false`, so normal queries never load it.
2. Only `GET /api/properties/:id`, which needs login plus access to that property, asks for `+ownerDetails`.
3. The public controller builds a new object using an allowlist (DTO) of safe fields, so even a new private field added later can't leak.

**6. What is the difference between 401, 403 and 404 in this module?**
- **401:** not logged in.
- **403:** logged in, but your role can't do this action. For example, an Agent trying to publish, or to change the price.
- **404:** the property doesn't exist *or* it isn't assigned to you. Using 404 for other agents' properties means we don't even confirm that they exist.

**7. How does the backend stop an Agent from seeing other agents' properties?**
Every query adds `accessScope`: `{ agencyId, assignedAgent: req.user._id }` for an Agent. It is applied *after* the query filters, so `?assignedAgent=someoneElse` is overwritten. Hiding buttons in React is not security; the server check is.

**8. Where does `agencyId` come from, and why not from the request?**
From `req.user.agencyId`, which `requireAuth` loads from the database. Zod removes any `agencyId` sent in the body. If the frontend could send it, a user could create or read data in another agency.

**9. What must be true before a property can be published?**
- At least 1 photo.
- A price, or "Price on request" ticked.
- A city and a society.
- A size.

`publishProblems()` returns the missing items and the API answers **409** with the list. The same check runs when a published listing is edited, or when its last photo is removed.

**10. Why archive instead of delete?**
Leads, appointments and reports (later modules) will point to properties. Deleting a property would break that history and its public links. Archived listings disappear from the website but stay in the records. A hard delete is allowed only for drafts that were never published.

**11. How is a photo uploaded, step by step?**
1. The browser sends `multipart/form-data`.
2. Multer keeps the files in memory and checks their type and size (5 MB, max 10 per request).
3. Our code checks the file's first bytes ("magic numbers"), because a renamed text file can't fake those.
4. Each file is streamed to Cloudinary into `estatepro/<agencyId>/properties/<propertyId>`.
5. The `url` and `publicId` are saved on the property.

If any upload fails, the photos already uploaded are deleted again (rollback).

**12. Why save `publicId` and not only the URL?**
Cloudinary deletes files by `publicId`. Without it, removing a photo from a listing would leave the file in storage forever and waste space.

**13. How do size filters work when sizes are entered in Marla, Kanal, Sq ft or Sq yd?**
The model also stores `areaSqft`, calculated on every save (1 Marla = 225, 1 Kanal = 4,500, 1 Sq yd = 9). A filter like "4–6 Marla" is converted to square feet (900–1,350) and compared with `areaSqft`. Different units can then be compared and sorted.

**14. What is NoSQL injection, and how is it prevented here?**
An attacker sends query operators like `?price[$gt]=0` or `{ "$where": ... }` to change a MongoDB query. Here:
- Zod validates every query parameter and removes unknown ones.
- `buildPropertyFilter` copies known fields one by one.
- Search text is escaped before it goes into a regex.

So user input is never passed straight into `find()`.

**15. Why do all indexes start with `agencyId`?**
Every query filters by agency first. A compound index `{ agencyId, ... }` lets MongoDB jump straight to one agency's records and then use the other fields (status, society, price). It also makes "unique within the agency" possible for `referenceCode` and `slug`. This prepares the system for multi-agency SaaS later.

## Practical assignment

Do these yourself. Run `npm run dev` from the EstatePro folder first.

1. **Add a real listing as Admin.** Add a 10 Marla house in Faisal Hills, Block C, for sale at 1,45,00,000, with 2 photos and owner details. Click **Save and publish**. Check:
   - the code is **EP-1001**;
   - the price shows as "PKR 1.45 Crore".
2. **Test the publish rule.** Add a shop for rent with **no photo**. Click **Save and publish**. Write down the message you get. Then add a photo and publish it from the view page.
3. **Test the Agent rules.**
   - Create an agent in Users and assign the house to them.
   - Log in as the agent (use another browser or a private window) and change the availability to *Reserved*.
   - In Postman, as the agent, send `PATCH /api/properties/<id>` with `{ "price": 1 }`. What status code do you get, and why?
4. **Test the public API.** Open `http://localhost:5000/api/public/properties` in the browser.
   - Find your house.
   - Confirm that the owner name does **not** appear.
   - Archive the house and refresh. What changed?
5. **Code question (write the answer).** In `backend/src/controllers/propertyController.js`, find `listProperties`. Explain why `...accessScope(req)` is written *after* `...buildPropertyFilter({}, query)`. What would go wrong if the order were reversed?
