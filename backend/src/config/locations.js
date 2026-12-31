// Location list shape: city → societies → (phases → blocks) or (blocks directly).
//
// The REAL list is stored per agency in the database (AgencySettings.locations) and the Admin
// edits it on the Locations page. This file only holds:
//   1. DEFAULT_LOCATIONS — the starting list, copied into the database the first time it's needed
//   2. checkLocation()   — the rule "these values exist in the list AND belong together"

export const DEFAULT_LOCATIONS = [
  {
    city: "Taxila",
    societies: [
      {
        name: "Taxila Gardens",
        phases: [
          { name: "Phase 1", blocks: ["Block A", "Block B", "Block C", "Block D", "Block E", "Block F"] },
          { name: "Phase 2", blocks: ["Block A", "Block B", "Block C"] },
        ],
      },
      { name: "Faisal Hills", blocks: ["Block A", "Block B", "Block C", "Block D"] },
      { name: "Taxila Cantt" },
      { name: "Hill View", phases: [{ name: "Phase 1" }, { name: "Phase 2" }] },
      { name: "Kohsar Colony" },
      { name: "Kohsar Extension" },
      { name: "HMC Road" },
    ],
  },
];

// Checks one listing location against a location list.
// Returns null when valid, or { field, message } for the first problem.
export const checkLocation = (locations, { city, society, phase, block }) => {
  const cityEntry = locations.find((c) => c.city === city);
  if (!cityEntry) return { field: "location.city", message: "Choose a city from the list" };

  const societyEntry = cityEntry.societies?.find((s) => s.name === society);
  if (!societyEntry) return { field: "location.society", message: `Choose a society in ${city}` };

  const phases = societyEntry.phases ?? [];
  let blocks = societyEntry.blocks ?? [];

  if (phase) {
    const phaseEntry = phases.find((p) => p.name === phase);
    if (!phaseEntry) return { field: "location.phase", message: `${society} has no ${phase}` };
    blocks = phaseEntry.blocks ?? [];
  } else if (phases.length > 0 && block) {
    return { field: "location.phase", message: `Choose a phase of ${society} before the block` };
  }

  if (block && !blocks.includes(block)) {
    return { field: "location.block", message: `${block} is not in ${phase ? `${society} ${phase}` : society}` };
  }

  return null;
};
