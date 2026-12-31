// Module 5 — labels and helpers for agents

export const AGENT_PUBLICATION_LABELS = { draft: "Not on website", published: "On website", archived: "Archived" };
export const AGENT_PUBLICATION_TONES = { draft: "gray", published: "green", archived: "brass" };
export const AGENT_PUBLICATION_OPTIONS = [
  { value: "draft", label: "Not on website (draft)" },
  { value: "published", label: "Show on website (published)" },
  { value: "archived", label: "Archived" },
];

export const SPECIALTY_SUGGESTIONS = ["Houses", "Plots", "Commercial", "Rentals", "Apartments", "Projects", "Construction"];

// Older agents may have no profile yet: treat it as a draft
export const agentPublication = (agent) => agent?.agentProfile?.publicationStatus ?? "draft";

// Small square Cloudinary copy for profile photos
export const avatarUrl = (url, size = 96) =>
  url?.includes("/image/upload/") ? url.replace("/image/upload/", `/image/upload/c_fill,g_face,w_${size},h_${size},q_auto,f_auto/`) : url;

export const listingCountText = (counts) => {
  const total = counts?.total ?? 0;
  return `${total} listing${total === 1 ? "" : "s"}`;
};

// " 2 listings and 1 lead were moved." after deactivating or deleting an agent ("" when nothing moved)
export const handOverText = (moved = 0, movedLeads = 0, movedVisits = 0) => {
  const parts = [
    moved > 0 && `${moved} listing${moved === 1 ? "" : "s"}`,
    movedLeads > 0 && `${movedLeads} lead${movedLeads === 1 ? "" : "s"}`,
    movedVisits > 0 && `${movedVisits} visit${movedVisits === 1 ? "" : "s"}`,
  ].filter(Boolean);
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0];
  return parts.length ? ` ${list} ${moved + movedLeads + movedVisits === 1 ? "was" : "were"} moved.` : "";
};