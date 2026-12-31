import { z } from "zod";

const nameField = z
  .string({ error: "Name is required" })
  .trim()
  .min(1, "Name can't be empty")
  .max(60, "Names must be at most 60 characters");

// Adds an error for every name that appears twice in one list ("Block A" and "block a" count as the same)
const noDuplicates = (getName, what) => (list, ctx) => {
  const seen = new Set();
  list.forEach((item, index) => {
    const key = getName(item).toLowerCase();
    if (seen.has(key)) {
      ctx.addIssue({ code: "custom", path: [index], message: `${what} "${getName(item)}" appears twice` });
    }
    seen.add(key);
  });
};

const blocksField = z.array(nameField).max(100, "At most 100 blocks").default([]).superRefine(noDuplicates((b) => b, "Block"));

const phaseSchema = z.object({ name: nameField, blocks: blocksField });

const societySchema = z
  .object({
    name: nameField,
    phases: z.array(phaseSchema).max(50, "At most 50 phases").default([]).superRefine(noDuplicates((p) => p.name, "Phase")),
    blocks: blocksField,
  })
  .refine((s) => !(s.phases.length > 0 && s.blocks.length > 0), {
    message: "A society with phases keeps its blocks inside the phases",
    path: ["blocks"],
  });

const citySchema = z.object({
  city: nameField,
  societies: z
    .array(societySchema)
    .max(300, "At most 300 societies per city")
    .default([])
    .superRefine(noDuplicates((s) => s.name, "Society")),
});

// PUT /api/locations   { locations: [ { city, societies: [ { name, phases: [{ name, blocks }], blocks } ] } ] }
export const locationsSchema = z.object({
  locations: z.array(citySchema).max(50, "At most 50 cities").superRefine(noDuplicates((c) => c.city, "City")),
});
