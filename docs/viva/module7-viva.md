# Module 7 — Appointment and Property Visit Management: Viva Questions

**1. What is an appointment in EstatePro?**
An appointment is one planned property visit with a customer. It is saved in the `Appointment` collection. It always belongs to a lead (`leadId`). It can link a listing (`propertyId`), and it has one agent who shows the property.

**2. Why must every appointment belong to a lead?**
A visit is one step in following up a customer. Linking it to the lead keeps the whole story in one place: the lead page shows its visits, and visit changes add notes to the lead. It also stops "orphan" visits that nobody follows up.

**3. Why do we store times in UTC but show them in Pakistan time?**
UTC is one world clock, so the database never depends on where the server runs (Render may run in the USA). We show times with `timeZone: "Asia/Karachi"`, so every user sees Pakistan time. Our test ran the server and the browser in New York time, and the page still showed 11:00 am Pakistan time.

**4. How does the server read "2026-12-20T15:30" that the form sends?**
The form sends Pakistan time without a zone. The validator adds `+05:00` (`2026-12-20T15:30+05:00`), and JavaScript turns it into the UTC moment `10:30Z`, which MongoDB stores. Pakistan has no daylight saving, so `+05:00` is always right and we need no date library.

**5. What is a state machine and where is it used?**
A state machine is a fixed list of the allowed status moves. `NEXT_STATUSES` says that pending can become confirmed, completed, cancelled or rescheduled; confirmed can become completed, cancelled or rescheduled; completed, cancelled and rescheduled are final. `canMove()` checks every change, so a cancelled visit can never be "completed".

**6. How does rescheduling work, and why not just change the date?**
The old visit gets status `rescheduled` and a link `rescheduledTo`. A new pending visit is created with `rescheduledFrom`. History is never lost: staff can see that the customer moved the visit, and when.

**7. How do you find a clash (overlap) between two visits?**
Two time ranges overlap when `start1 < end2 AND end1 > start2`. The query looks for the same agent, open status (pending or confirmed), `scheduledAt < newEnd` and `endsAt > newStart`. We store `endsAt` so this is one simple indexed query.

**8. Why is a clash a warning (409) and not a hard error?**
Sometimes two visits close together are fine, for example two houses in the same street. So the server answers `409` with `code: "CLASH"` and the list of clashes. The Admin can pick another time or press "Schedule anyway", which sends `allowClash: true`.

**9. What can an Agent do with appointments, and how is it enforced?**
Agents can only confirm, complete and add notes on their own visits. Schedule, edit, reschedule and cancel are Admin only. The routes use `requireRole("admin")` (answer 403), and `appointmentScope` adds `assignedAgent = me` to every query (answer 404 for other agents' visits). Hiding buttons is only for comfort; the server is the real guard.

**10. Why does an Agent get 404, not 403, for another agent's visit?**
403 would tell them the visit exists. 404 gives no information about other agents' customers.

**11. What happens to the lead when you schedule, cancel or complete a visit?**
Scheduling moves the lead to "Visit scheduled" (if it was new, contacted or interested). Reschedule, cancel and complete add a note to the lead. When completing, staff may also set the lead's next status, for example "Interested".

**12. How do you stop cross-agency links?**
The `agencyId` comes from the logged-in user, never from the request. The lead, the listing and the agent are all searched with `{ _id, agencyId }`. If one is not found in this agency, the server answers 404 and creates nothing.

**13. How are "Today", "Upcoming" and "Past" calculated?**
The server works out the start and end of the Pakistan day (`T00:00:00+05:00`) and compares `scheduledAt` with those moments. Upcoming is from now on (soonest first), past is before now (latest first).

**14. What happens to visits when an agent is deactivated or deleted?**
Their open visits move to another active agent with `updateMany`, together with their listings and leads. Visits can't be left unassigned, because someone must show the property, so the dialog only offers "move".

**15. How does the week calendar work without a library?**
The page asks for one week (`from` Monday, `to` Sunday, Pakistan days), then groups visits by `pkDay(scheduledAt)` into 7 boxes. Day arithmetic is done at 12:00 UTC, so no timezone can move a date to the wrong day. On computers it shows 7 columns; on phones, one day under another.

---

## Practical assignment

1. Make a test lead for yourself (Leads → Record lead, your own phone number).
2. Open it and press **Schedule visit**. Choose tomorrow at 4:00 pm and an agent. Check that the lead status changed to "Visit scheduled".
3. Schedule a second visit for the **same agent** tomorrow at 4:30 pm. Read the clash warning, then press "Schedule anyway".
4. Open **Appointments → Calendar** and find both visits on tomorrow's box.
5. Log in as that agent (another browser or a private window). Confirm one visit. Check that you **cannot** see Reschedule or Cancel.
6. Back as Admin, reschedule the other visit to the day after. Open the old visit and follow the link to the new one.
7. In Postman, run "List visits". Find `scheduledAt` in the answer and explain why it shows 11:00 UTC for a 4:00 pm visit.
8. Bonus: in Postman, log in as the agent and try "Cancel (Admin, reason required)". Which status code do you get, and why?

When you finish, delete your test lead's visits by cancelling them, and set the lead to "Lost".
