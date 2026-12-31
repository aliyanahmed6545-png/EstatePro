import api from "./api.js";

// The agency's city → society → phase → block list (dashboard forms and filters).
// It rarely changes, so it is loaded once and kept in memory for this browser tab.
let cached = null;

// Every level always has its arrays, so the pages never need to check for "undefined"
const normalize = (locations) =>
  locations.map((c) => ({
    city: c.city,
    societies: (c.societies ?? []).map((s) => ({
      name: s.name,
      phases: (s.phases ?? []).map((p) => ({ name: p.name, blocks: p.blocks ?? [] })),
      blocks: s.blocks ?? [],
    })),
  }));

export const getLocations = async () => {
  if (!cached) {
    cached = api
      .get("/locations")
      .then(({ data }) => normalize(data.locations))
      .catch((error) => {
        cached = null; // try again next time
        throw error;
      });
  }
  return cached;
};

// Admin: save the whole edited list. The server refuses (409) to remove places that listings use.
export const saveLocations = async (locations) => {
  const { data } = await api.put("/locations", { locations });
  const saved = normalize(data.locations);
  cached = Promise.resolve(saved); // forms and filters see the new list at once
  return saved;
};

// Helpers for cascading dropdowns
export const societiesOf = (locations, city) => locations.find((c) => c.city === city)?.societies ?? [];

export const phasesOf = (locations, city, society) =>
  societiesOf(locations, city).find((s) => s.name === society)?.phases ?? [];

export const blocksOf = (locations, city, society, phase) => {
  const societyEntry = societiesOf(locations, city).find((s) => s.name === society);
  if (!societyEntry) return [];
  if (phase) return societyEntry.phases?.find((p) => p.name === phase)?.blocks ?? [];
  return societyEntry.phases?.length ? [] : societyEntry.blocks ?? [];
};
