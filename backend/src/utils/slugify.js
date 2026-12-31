// "Niaz Heights, Taxila!" → "niaz-heights-taxila" (Module 9 projects have no reference code)
export const makeSlugBase = (text) =>
  String(text)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");

// "5 Marla House, Taxila Gardens!" + "EP-1042" → "5-marla-house-taxila-gardens-ep-1042"
// The reference code at the end makes every slug unique, even when two titles are identical.
export const makeListingSlug = (title, referenceCode) => {
  const base = String(title)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // remove accents
    .replace(/[^a-z0-9]+/g, "-") // anything that's not a letter/number becomes "-"
    .replace(/^-+|-+$/g, "") // no "-" at the start or end
    .slice(0, 80)
    .replace(/-+$/g, "");

  const code = referenceCode.toLowerCase();
  return base ? `${base}-${code}` : code;
};
