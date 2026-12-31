# Module 10 — Construction Service Inquiries and Portfolio: Viva Questions

**1. What does Module 10 do, and what does it NOT do?**
It lets customers request a construction service (house construction, grey structure, finishing, design, renovation and others) through a website form. It also shows a portfolio of completed work with photos and who built it. It handles inquiries and showcase content only. There is no progress tracking, contractors, materials, labour, expenses or payments. That is a Phase 2 idea, kept out to keep Phase 1 deliverable.

**2. Why are construction inquiries saved in the existing Lead collection instead of a new "ConstructionInquiry" collection?**
A construction inquiry is still a customer asking the agency for something. Staff do the same work on it: assign an agent, call, change the status, add notes, see the customer's history. With one Lead collection, `inquiryType = "construction_service"` tells the inquiry types apart. All the Module 6 features (status chips, agent filter, timeline, repeat-customer matching, agent access rules) work with no new code. A separate collection would duplicate all of that and split one customer's history into two places.

**3. What is a nested optional object, and where do we use one?**
It is an object field inside a document that exists only when it is needed. `constructionDetails` (service, site location, plot size, budget, start date, description, photos) is present only on construction inquiries, and `listingRequestDetails` only on "sell my property" requests. Other leads simply don't have these fields. In Mongoose we use `{ type: constructionSchema, default: undefined }`, so no empty object is stored. MongoDB is schema-flexible, so different documents in one collection may carry different optional parts.

**4. Why not put all construction fields at the top level of the Lead?**
The Lead would get many fields that are empty for most leads (budget, start date, plot size…). That is confusing and easy to misuse. Grouping them in `constructionDetails` makes it clear they belong together and to one inquiry type. It also lets the validator check the whole group in one place.

**5. Why is the portfolio a separate small collection, not leads or properties?**
Portfolio items are neither customer inquiries (Lead) nor things for sale or rent (Property). They have their own fields: `builtBy`, `completionYear`, and before/after photo labels. They also have their own life: draft, published, archived, featured, and their own public page. Mixing them into Property would add `if (isPortfolio)` checks everywhere and risk portfolio items appearing in property searches. It is a small, simple collection with a clear purpose.

**6. How does the website form reach the dashboard? Describe the flow.**
1. The customer fills in the "Build my house" form (Module 1 will build the page). The browser sends `POST /api/public/construction-inquiries`: JSON, or multipart with a `data` text field plus up to 5 photos.
2. The rate limiter runs first. Multer reads the photos into memory, `parseMultipartData` turns `data` back into `req.body`, and the Zod schema validates it with `.strict()`.
3. The controller checks the honeypot and duplicate submissions, checks the photo bytes, uploads the photos to Cloudinary, then saves a Lead (`inquiryType construction_service`, `source website`, `status new`). If saving fails, the photos are deleted again.
4. The lead appears on the dashboard's "Construction inquiries" page, which calls `GET /api/leads?inquiryType=construction_service`. The Admin assigns an agent, and the agent works on it in "My leads".

**7. How do we prove the public form cannot set the status, agent or agencyId?**
The public schema uses `.strict()`, so any key that is not allowed (`status`, `assignedAgent`, `agencyId`, `source`, `notes`, `inquiryType`, or `images` inside the JSON) is rejected with 400 before the controller runs. The server then sets these values itself: the agency comes from the server configuration, the status is `new`, the source is `website`, and there is no agent. Our API test sends each of these keys and checks for 400, and checks that nothing was saved.

**8. Why can't the customer send image URLs in the JSON?**
Photos must be real files that we upload to our own Cloudinary account. If the customer could send `{ url, publicId }`, they could make our dashboard show any image from anywhere, or point `publicId` at one of our own files so that deleting the lead deletes it. Only the server writes the `images` list, after uploading the real files.

**9. What is the honeypot and why does it answer 201?**
It is a hidden form field called `website`. People can't see it, so they leave it empty, while simple spam bots fill every field. If it is filled, the server saves nothing but still answers "Thank you" (201). The bot can't tell it was caught, so it doesn't try again in a smarter way.

**10. How are the photos checked?**
There are three layers:
- Multer accepts only image MIME types, at most 5 files of 5 MB each.
- `looksLikeImage` checks the first bytes of each file (the "magic numbers" of JPG, PNG and WebP), because a fake file can claim to be `image/png`.
- Cloudinary only accepts jpg, png and webp formats.

**11. How does the "filter by service" work on the server?**
The list query accepts `requestedService`. The controller turns it into `{ inquiryType: "construction_service", "constructionDetails.requestedService": value }`. Dot notation lets MongoDB match a field inside a nested object. A compound index `{ agencyId, inquiryType, constructionDetails.requestedService, createdAt }` keeps this fast. The other filters (status, agent, dates) are the same code as Module 6.

**12. What is `builtBy`, and why does it have a default?**
It says who did the work, shown as "Built by …" on the website. Usually it is the agency's own construction team, so when the Admin leaves it empty the server uses the agency's name. It can also name a partner builder, which is honest towards customers. Clearing it later brings the agency name back.

**13. What are before/after labels, and how are they stored?**
Each portfolio photo has `label: "before" | "after" | "other"` in its embedded image object. The Admin sets it with `PATCH /api/portfolio/:id/images/:imageId { label }`. The public API returns the labels, plus `hasBeforeAfter` on cards, so the website can show "before and after" comparisons. Exactly one photo is the cover: a `pre("validate")` hook makes sure of that.

**14. How do we make sure only published portfolio items are public?**
Every public query includes `{ agencyId: currentAgency, publicationStatus: "published" }`, so drafts, archived items and other agencies' items return 404, exactly like missing ones. The response is built field by field (an allowlist DTO), so `_id`, `agencyId`, Cloudinary `publicId`, `createdBy` and `updatedBy` never leave the server. The test checks the JSON text for these words.

**15. Why can't a published portfolio item be deleted?**
Once something has been on the website, customers may have seen it or shared its link, so we keep it for the record and archive it instead (hidden, can be restored). Delete is only for mistakes: items that were never published (`publishedAt` is empty). Deleting also removes their photos from Cloudinary.

**16. What are the "Want to build yours?" buttons on a portfolio item?**
The public item detail returns `inquiry.requestedService`, so the website's Send Inquiry button opens the construction form with that service already chosen. WhatsApp and Call Now use the agency's numbers from AgencySettings. The public page itself is built in Module 1, and the API is ready now.

---

## Practical assignment

1. In Postman, send **Public: construction inquiry (JSON)** with your own name and a phone number. Then open the dashboard → **Construction inquiries**. Find the inquiry and write down its status and agent. Who set those values?
2. Send the same request again with `"status": "converted"` added. What status code do you get, and why? Check that no second lead was created.
3. Send the inquiry again unchanged within 10 minutes. You get 201, but how many leads exist now? Explain which check did that.
4. Send it with the hidden field `"website": "spam"`. What does the server answer, and what does it save?
5. Open the inquiry, assign an agent, change the status to "Contacted" and add a note. Log in as that agent and find it in **My leads**.
6. In MongoDB Compass, find your lead. Which fields exist on it that a normal property inquiry does not have? Explain "nested optional object" with this example.
7. In **Portfolio**, add a finished house with 2 photos. Mark one photo "Before" and one "After", then publish it. Open `GET /api/public/portfolio/<slug>` in Postman: what does `builtBy` show, and which fields are NOT returned?
8. Change "Built by" to a partner builder name, then clear it. What does it become, and why?
9. Archive the item and call the public URL again. What status code do you get?
10. Write 5–6 lines: why are construction inquiries stored as Leads, while the portfolio has its own collection?
