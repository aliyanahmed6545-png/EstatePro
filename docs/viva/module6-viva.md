# Module 6 — Lead and Customer Management: Viva Questions

**1. What is a lead in EstatePro?**
A lead is one customer inquiry saved in the `Lead` collection. Website forms, WhatsApp, phone calls and office visits all become leads. Staff follow each lead up by changing its status and adding notes.

**2. Why one Lead collection instead of separate collections for each inquiry type?**
All inquiries share the same work: assign, change status, add notes, look up the customer. `inquiryType` says what the lead is about. Extra data lives in nested objects (`listingRequestDetails`, `constructionDetails`), so there is one list, one set of filters and one set of rules.

**3. What is the difference between a public and a private endpoint here?**
Public endpoints (`/api/public/inquiries`, `/api/public/listing-requests`) need no login. They can only CREATE a lead and they answer with a short "thank you". Private endpoints (`/api/leads`) need a JWT cookie and a role, and they return full lead data.

**4. How do you stop the public from setting `status`, `assignedAgent` or `agencyId`?**
The public Zod schemas use `.strict()`: any key that is not on the list causes a 400 error. The server then sets status `new`, source `website` and the agency itself. The agent comes from the listing, never from the request.

**5. Where does `agencyId` come from on a public request, when nobody is logged in?**
From the server's own configuration (`AGENCY_SLUG` in `.env`, read by `getCurrentAgency()`). It never comes from the request body.

**6. What is rate limiting and how is it used?**
It counts requests per IP address in a time window. `inquiryLimiter` allows 5 form submissions per 15 minutes (configurable). After that the answer is `429 Too Many Requests`, so a script can't flood the leads list.

**7. What is a honeypot?**
It is a hidden form field (`website`) that people never see, so they leave it empty. Simple spam bots fill every field. If it is filled, the server answers "thank you" like normal but saves nothing, so the bot doesn't learn it was caught.

**8. Why normalize phone numbers?**
Customers type `0300-1234567`, `+92 300 1234567` or `3001234567`. `normalizePhone` turns all of them into `923001234567`. Only then can we match repeat customers and build `wa.me/923001234567` links.

**9. How are repeat customers found?**
`phoneNormalized` has an index together with `agencyId`. A new lead sets `isRepeat` if a lead with the same phone already exists in the agency. `GET /api/leads/:id/history` lists the other leads with the same phone.

**10. Can an agent see a customer's whole history?**
No. The history query uses the same `leadScope` as everything else, so an agent sees only the earlier leads that are assigned to them.

**11. Why is `statusHistory` an array of `{ from, to, by, at }` instead of just the current status?**
It is an append-only record: who changed what, and when. The lead page shows it as a timeline, and Module 8 can use it for reports such as "time from new to contacted". The current `status` is kept as well, for fast filtering.

**12. Why do we store `listingSnapshot` when we already have `propertyId`?**
The snapshot copies the reference code and title at inquiry time. Staff can search leads by "EP-1042" without a join, and the lead stays readable even if the listing's title changes later.

**13. Explain the aggregation used for the status chips.**
`Lead.aggregate([{ $match: filters }, { $group: { _id: "$status", count: { $sum: 1 } } }])`. `$match` keeps this user's leads with the current filters, and `$group` gives one row per status with a count. One database call fills every chip.

**14. Why can't a listing with leads be deleted, and what happens to an agent's leads when the agent is deleted?**
Deleting the listing would break the leads' link to it, so the API answers 409: "Archive it instead". When an agent is deleted or deactivated, their listings AND leads must first move to another agent or become unassigned (`updateMany`).

**15. Describe the full flow from the website form to the admin dashboard.**
1. The browser sends `POST /api/public/inquiries` with JSON.
2. Express runs `publicReadLimiter`, then `inquiryLimiter` (429 if too many).
3. `validate(publicInquirySchema)` cleans the data and refuses extra keys (400).
4. The controller checks the honeypot, finds the agency from `.env`, and finds the PUBLISHED listing by reference code (404 if not found).
5. It skips duplicates from the last 10 minutes, then `createLead()` normalizes the phone, sets `isRepeat` and the first timeline row, and saves.
6. The response is "thank you" (201).
7. In the dashboard, `GET /api/leads` (with the JWT cookie) runs `requireAuth` → `requireRole` → `leadScope`, so the new lead appears in the Admin's list and in the assigned agent's "My leads".

---

## Practical assignment

1. In Postman, run **Module 6 - Website forms → Property inquiry** using the reference code of one of your PUBLISHED listings. Then open Leads in the dashboard and find the lead by its EP code.
2. Send the same request again at once. Explain why no second lead appears.
3. Send **SECURITY: try to set status**. Write down the status code and the error, and explain which line of code refused it.
4. In the dashboard, record a WhatsApp lead with the SAME phone number but typed as `+92 3xx xxxxxxx`. Check that the lead page says "Repeat customer" and lists the earlier inquiry.
5. Log in as an agent and open the address of a lead that is NOT assigned to them. What do you see, and why 404 and not 403?
6. Send a listing request in Postman, then use "Create listing from this request". Check that the lead page now shows "Listing created".

Write 2–3 lines for each step: what you did, what happened, and why.
