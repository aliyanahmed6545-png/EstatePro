# Module 1 — Public Website: Viva Questions and Practical Assignment

## What was built

| Page | URL | Data from |
|---|---|---|
| Home | `/` | featured listings, latest plots, projects, portfolio, agents, testimonials |
| Properties (buy / rent) | `/properties?purpose=sale` or `rent` | `GET /api/public/properties` |
| Plots | `/plots` | `GET /api/public/plots` |
| Property / plot detail | `/properties/:slug`, `/plots/:slug` | `GET /api/public/properties/:slug` (or `/plots/:slug`) |
| Projects, project, unit | `/projects`, `/projects/:slug`, `/units/:slug` | `/api/public/projects…`, `/api/public/units/:slug` |
| Agents, agent profile | `/agents`, `/agents/:slug` | `/api/public/agents…` |
| Construction | `/construction` | portfolio + `POST /api/public/construction-inquiries` |
| Sell or rent your property | `/sell` | `POST /api/public/listing-requests` |
| About, Contact, Privacy, 404 | `/about`, `/contact`, `/privacy`, any other URL | settings (+ `POST /api/public/inquiries`) |

Key files:
- `frontend/src/services/publicService.js` holds every public API call.
- `components/public/ContactActions.jsx` holds the three contact buttons.
- `components/public/InquiryForm.jsx` is the inquiry form.
- `components/public/Cards.jsx` holds the cards and the gallery.
- `utils/money.js` is the PKR Lakh/Crore formatter.
- `utils/contact.js` builds the WhatsApp and tel: links.
- `utils/publicFilters.js` handles the URL filters.
- `hooks/useFetch.js` loads data for a page.
- `hooks/usePageMeta.js` sets the page title and meta description (SEO).
- `layouts/PublicLayout.jsx` is the header, menu and footer.

---

## Viva questions with answers

**1. Explain the data flow when a customer opens `/plots?isCorner=true`.**
1. React Router renders `ListingsPage` (mode "plots").
2. The page reads the URL with `useSearchParams`.
3. `readFilters()` keeps only the allowed keys and values.
4. `useFetch` calls `listPlots()` in `publicService.js`, and Axios sends `GET /api/public/plots?isCorner=true`.
5. On the server, Express matches the route in `publicRoutes.js`, and Zod validates the query.
6. The controller builds a MongoDB query: `{ agencyId, publicationStatus: "published", propertyType in plot types, "plotDetails.isCorner": true }`.
7. The response goes through an allowlist DTO, so it contains no owner details.
8. The JSON comes back, the state updates, and the cards re-render.

**2. Why do the filters live in the URL and not in `useState`?**
- A customer can copy the link and send it on WhatsApp.
- Refresh, Back and Forward keep the filters.
- The page has a single source of truth: the URL decides what is loaded.

`useState` would lose the filters on refresh and could not be shared.

**3. What does `readFilters()` protect against?**
Someone can edit the URL by hand, for example `?propertyType=castle&minPrice=abc&page=-3`. Without `readFilters()`, the API would answer 400 and the page would show an error. `readFilters()` drops unknown keys and invalid values, so the page simply ignores them. The backend still validates everything on its own, because security must never rely on the frontend.

**4. How is the WhatsApp link built?**
`https://wa.me/<number>?text=<message>`:
- The number comes from AgencySettings, stored as digits in the format `923001234567` (country code, no `+`, no leading 0).
- The message is built by `listingMessage()`: reference code, name, place, price, and a request for details or a visit.
- `encodeURIComponent` encodes the message so spaces, `&`, `,` and line breaks survive in the URL.

**5. Does clicking WhatsApp create a Lead? Why not?**
No. The link just opens WhatsApp, and the conversation happens outside our system, so we don't know whether the customer actually sent the message. The project rules say a WhatsApp click must not create a lead. Staff record WhatsApp inquiries by hand (source `whatsapp`) in Module 6.

**6. How does a public inquiry become a Lead?**
1. `InquiryForm` validates the fields with React Hook Form and Zod, then posts `{ customerName, phone, email?, message?, referenceCode | projectSlug, consentGiven, website }` to `/api/public/inquiries`.
2. The server rate-limits the request, rejects unknown keys (`.strict()`), and checks the honeypot.
3. It looks up the listing by reference code within this agency. Only published listings are accepted.
4. It sets `inquiryType` itself (property, standalone_plot, project_unit, project, or general_contact when no listing is given), `source: "website"` and `status: "new"`.
5. It normalizes the phone and links the customer's earlier leads (repeat customer).
6. It saves the Lead, which appears in Dashboard → Leads.

**7. Why does the client not send `inquiryType`, `status` or `agencyId`?**
Anything sent by the browser can be faked. The server works these out from trusted data:
- the agency from `AGENCY_SLUG`,
- the type from the listing that was found,
- the status is always "new".

The schema is `.strict()`, so sending these fields returns 400.

**8. What is the honeypot field?**
It is a hidden input called `website`. People never see it or fill it in. Simple spam bots fill in every field. If `website` has a value, the server treats the request as spam. It is cheap spam protection that works alongside rate limiting.

**9. What is a reusable component? Give an example from this module.**
A reusable component is one component that takes props and is used in many places. `ContactActions` takes `whatsappMessage`, `inquiry` and `onInquiry`, and it is used on:
- the property, plot, project and unit pages,
- the Home contact strip,
- the Contact page.

If the WhatsApp button needs to change, we change one file. `PropertyCard` is another example: Home, the listings pages, the agent profile and "Similar properties" all use it.

**10. What are props? How do `onInquiry` and `inquiry` change `ContactActions`?**
Props are inputs passed from a parent component to a child.
- With `inquiry` (a target and a title), "Send inquiry" opens a pop-up form.
- With `onInquiry` (a function), it calls that function instead. Detail pages pass a function that scrolls to the inline form.

The same component behaves differently because of its props.

**11. How are prices shown in Lakh and Crore?**
`formatPKR()` in `utils/money.js`:

| Amount | Rule | Shown as |
|---|---|---|
| 14,500,000 | ≥ 1 crore: divide by 10,000,000 | "PKR 1.45 Crore" |
| 7,300,000 | ≥ 1 lakh: divide by 100,000 | "PKR 73 Lakh" |
| 45,000 | below 1 lakh: digits | "PKR 45,000" |

Rent adds "/ month", and `priceOnRequest` shows "Price on request". Every price on the website and dashboard goes through this one function.

**12. How do you handle loading, error and empty states?**
`useFetch` returns `{ loading, error, data, notFound, reload }`. Each page shows:
- a skeleton while loading,
- `ErrorState` with "Try again" (which calls `reload`) on error,
- `EmptyState` with a helpful action when there are no results,
- a "not available" 404 page when a detail slug does not exist.

**13. What is `AbortController` doing in `useFetch`?**
When the filters change quickly, an old, slow request could finish after a newer one and show the wrong results. `useFetch` cancels the old request (`controller.abort()`) when its dependencies change, so only the newest answer is shown.

**14. How is SEO handled in a single-page app?**
`usePageMeta(title, description)` sets `document.title` (for example "TEST House (EP-1004) · askri real estate") and `<meta name="description">` for each page, using listing data and the SEO title and description from Settings. Each listing has a readable slug URL such as `/properties/5-marla-house-ep-1004`.

**15. How are owner (seller) details kept private?**
The public API never selects them. The public controller builds the response from an allowlist of safe fields. The e2e test checks that the owner's name, phone and notes never appear in the detail page's HTML. Hiding them in the frontend alone would not be enough, because anyone can read API responses.

**16. Why does `/properties/<plot-slug>` redirect to `/plots/<plot-slug>`?**
One listing should have one address (a canonical URL). That is better for SEO and for shared links. The page detects a plot type and uses `<Navigate replace>`, so the wrong URL does not stay in the browser history.

**17. How was the site made responsive and checked?**
- Tailwind mobile-first classes such as `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`.
- The filter sidebar becomes a "Filters" button on phones.
- Tables (plots, units) turn into cards on phones.
- On detail pages, the price and contact buttons move under the title on phones.
- A menu button replaces the navigation below 1280px.

The e2e test opens 16 pages at 9 widths (320 to 1366px) and fails if any page scrolls sideways.

**18. Name some accessibility measures.**
- Real `<label htmlFor>` for every field.
- `aria-current` on the active menu and tab items, `aria-pressed` on toggle buttons, `aria-expanded` on the menu button.
- A "Skip to content" link.
- `alt` text on photos.
- Touch targets at least 44px high.
- Error messages linked to their fields.
- Visible focus.
- Star ratings with an `aria-label` ("4 out of 5 stars").

**19. Why can the same Lead collection hold contact, listing-request and construction inquiries?**
They share the same workflow: customer, phone, status, assigned agent, notes and history. Only the nested details differ (`listingRequestDetails`, `constructionDetails`). One collection means one Leads page and one repeat-customer check, so no duplicate code.

---

## Practical assignment

1. **Your real contact details.** In Dashboard → Settings → Contact & WhatsApp, enter the agency's real WhatsApp and phone numbers. Open any published property and click **WhatsApp**. Check that the chat opens to your number, with the reference code and price in the message.
2. **Inquiry to Lead.** Publish one property. On the website, send an inquiry from its page. Find the lead in Dashboard → Leads and confirm that the type is "Property", the source is "Website" and the status is "New".
3. **URL filters.** On `/plots`, choose a city, a society and "Corner". Copy the URL, open it in a new tab and confirm the same results appear. Explain why that works.
4. **Change one component.** In `ContactActions.jsx`, change the label "Call now" to "Call us". Name every page where the label changed, and explain why changing one file was enough.
5. **Lakh/Crore.** Without running the code, say what `formatPKR(25000000)`, `formatPKR(850000)` and `formatPKR(30000, { perMonth: true })` return. Then check your answers in the browser console.
6. **Bonus.** Add a "Society" filter to the `/agents` page using the `area` query parameter the API already supports.
