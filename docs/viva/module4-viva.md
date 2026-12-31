# Module 4 — Residential and Commercial Plot Management: Viva Questions and Assignment

## 15 viva questions with answers

**1. What does Module 4 add?**
Standalone residential and commercial plots, for example "8 Marla plot, Plot 214, Faisal Hills Block A". They use plot-only details: plot and street number, corner, park facing, main road, possession and development status. They have their own list page, filters, and public API.

**2. Why are plots stored in the Property collection and not in a separate Plot collection?**
A plot shares almost everything with a house: reference code, slug, location, price options, photos, owner details, publication and agent rules. One collection means:
- one reference-code system, one search, and one set of security rules;
- leads (Module 6) can point to any listing with one `propertyId`.

A separate collection would copy all that code and data. CLAUDE.md also requires this.

**3. What is a conditional subdocument?**
A nested object that exists only for some documents. `plotDetails` is filled for plot types and empty (`undefined`) for buildings. MongoDB doesn't store empty fields, so houses don't waste space on it.

**4. Why two types (`residential_plot`, `commercial_plot`) instead of one type `plot` plus a category?**
- The type list already decides how a listing is shown and filtered. Two plot types keep "Residential plot" in the same Type dropdown and filter as "House".
- The same names are used for ProjectUnit unit types in Module 9, so reports can group them the same way.
- `plotCategory` is still stored (for the filter and the index), but the **server sets it from the type**, so the two can never disagree.

**5. How does Mongoose conditional validation work here?**
In `pre("validate")`, the model checks the final document:
- If the type is a plot and `plotDetails` is missing → `this.invalidate("plotDetails", ...)`.
- If the type is a building and `plotDetails` is present → invalid.
- A plot with bedrooms, bathrooms, floors or "furnished" → invalid.

`invalidate` adds a normal ValidationError, so the API answers 400 with the field name.

**6. Why check in Zod AND in the model?**
Zod runs first and gives a clear early message, for example "Plot details are only for plot types". But on a PATCH, Zod only sees the changed fields. If someone changes a house's type to `residential_plot` without sending plot details, only the model sees the whole document and catches it. The two layers together cover both cases.

**7. What happens if a plot's type is changed to `house`?**
The model refuses it (400) while `plotDetails` is still there. To really change it, the Admin must send `plotDetails: null` in the same request. The form doesn't offer this; plots and buildings stay in their own sections.

**8. Why one API (`/api/properties?kind=plot`) and not a separate `/api/plots` for staff?**
- **Option A (chosen):** reuse `/api/properties` with a `kind` filter. Create, edit, photos, publication, agent rules and owner privacy already exist and are tested, so plots get them for free.
- **Option B:** a new `/api/plots` router would repeat the same controllers and security checks, and the copies could become different over time.

For the public website we did add `/api/public/plots`. It is only a small wrapper that forces `kind=plot`, which gives the Plots page clean URLs.

**9. How do size filters work across Marla, Kanal, Sq ft and Sq yd?**
We store `areaSqft` (calculated on every save) and convert the filter to sq ft too. For example, "max 0.5 Kanal" becomes ≤ 2,250 sq ft.
- **Trade-off:** filtering per unit (for example `area.unit = "marla"`) would miss a 1 Kanal plot when someone searches "15–25 Marla".
- Converting everything to one unit finds every matching plot and allows sorting by size.
- The original unit is still shown to people exactly as entered.

**10. What is a compound index, and which ones did we add?**
An index on several fields in a fixed order. We added:
- `{ agencyId, propertyType, publicationStatus, "location.society", areaSqft }`
- `{ agencyId, propertyType, publicationStatus, price }`

Exact-match fields come first and the range field (size or price) comes last, so MongoDB can use the whole index. Boolean flags like `isCorner` aren't indexed: they split the data into only 2 groups, so an index helps little.

**11. Why is `?isCorner=true` the only accepted value, and not `false`?**
Buyers ask "show me corner plots"; nobody searches for "not corner". Accepting only `"true"` keeps the filter simple, and any other value (like `yes`) is rejected with 400.

**12. Which plot fields may an Agent change?**
The assigned Agent may change `plotDetails` (for example possession or development status when it changes) and availability, plus the Module 3 detail fields. Price, title, location and type are still Admin-only (403). An Agent sending `plotDetails` for a house still gets 400 from the model.

**13. How are owner details kept private for plots?**
In the same way as for houses:
- `select: false` in the model;
- only the Admin or the assigned Agent can read them;
- the public allowlist DTO copies only safe fields.

The DTO now includes the plot details (plot number, corner, etc.), because buyers need them, but never the owner. The tests search the public JSON for the owner's name and phone.

**14. What does `/api/public/plots/:slug` do with a house's slug?**
It answers 404, because that route adds `propertyType: { $in: PLOT_TYPES }` to the query. `/api/public/properties/:slug` still finds any published listing, so Module 3 links keep working.

**15. Why do Properties and Plots have different dashboard pages but share the form and view page?**
The list columns and filters differ: plots need plot number, corner/park/main-road tags, possession and development, while houses need bedrooms. The form and view page are 90% the same, so they are shared. They show plot fields (and hide rooms) when the type is a plot. The address (`/admin/plots/...` or `/admin/properties/...`) tells the page which section it is in.

## Practical assignment

1. **Add two real plots as Admin (sidebar → Plots → + Add plot):**
   - a 5 Marla residential corner plot that is **park facing**, with possession available;
   - a 1 Kanal commercial plot on a main road that is under development.

   Add 1 photo to each and publish them.
2. **Use the filters.**
   - Tick **Corner** and write down what is shown.
   - Clear the filters and set Size max **0.5 Kanal**. Which plot is shown, and why does a 5 Marla plot match a Kanal filter? (Hint: 1 Kanal = 20 Marla = 4,500 sq ft.)
3. **Test the security rule in Postman.** Run "House WITH plotDetails (expect 400)" from the Module 4 folder. Copy the error message into your notes.
4. **Check the public API.** Open `http://localhost:5000/api/public/plots`. Confirm that your plots are there, that the owner name is not, and that a house is not listed.
5. **Code question (write the answer).** In `backend/src/models/Property.js`, find the `pre("validate")` rules for plots. Explain why a PATCH that sends only `{ "propertyType": "residential_plot" }` for a house is refused, even though Zod accepted the request.
