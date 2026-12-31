// Make user text safe inside a regular expression: "a.b" must match a dot, not "any letter",
// and characters like "(" or "*" must not break the query or slow it down.
export const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Case-insensitive "contains" search
export const containsRegex = (text) => new RegExp(escapeRegex(text), "i");
