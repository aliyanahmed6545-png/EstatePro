import { useEffect, useId, useState } from "react";
import { getLocations, saveLocations } from "../../services/locationService.js";
import { getErrorMessage } from "../../services/api.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";

const MAX_NAME = 60;

// Small "type a name + Add" row. Checks empty and duplicate names before adding.
function AddRow({ label, placeholder, existing, onAdd, compact = false }) {
  const id = useId();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  const add = () => {
    const name = value.trim().replace(/\s+/g, " ");
    if (!name) return setError("Type a name first");
    if (name.length > MAX_NAME) return setError(`At most ${MAX_NAME} characters`);
    if (existing.some((n) => n.toLowerCase() === name.toLowerCase())) return setError(`"${name}" is already in the list`);
    onAdd(name);
    setValue("");
    setError("");
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <input
          id={id}
          value={value}
          maxLength={MAX_NAME + 10}
          onChange={(event) => {
            setValue(event.target.value);
            setError("");
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          className={`min-h-11 rounded-md border bg-white px-3 text-[14px] ${compact ? "w-44" : "min-w-0 flex-[1_1_220px]"} ${
            error ? "border-error" : "border-field"
          }`}
        />
        <Button variant="secondary" onClick={add} aria-label={label}>
          Add
        </Button>
      </div>
      {error && <p className="text-[13px] text-error">{error}</p>}
    </div>
  );
}

// Blocks as chips with a remove (×) button each
function BlockChips({ blocks, where, onRemove }) {
  if (blocks.length === 0) return <p className="text-[13px] text-muted">No blocks</p>;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {blocks.map((block) => (
        <li key={block} className="flex items-center rounded-full border border-line bg-subtle pl-3 text-[13px]">
          {block}
          <button
            type="button"
            onClick={() => onRemove(block)}
            aria-label={`Remove ${block} from ${where}`}
            className="ml-0.5 inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-error-bg hover:text-error"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </li>
      ))}
    </ul>
  );
}

const removeButton = "inline-flex min-h-11 cursor-pointer items-center px-2 text-[13px] font-semibold text-error hover:underline";

// Admin → Locations: the agency's own cities, societies, phases and blocks.
// Changes are made on the page first and stored only when "Save changes" is clicked.
// embedded: shown inside Settings → Locations tab (Module 8), so no page title of its own
export default function LocationsPage({ embedded = false }) {
  const [saved, setSaved] = useState(null); // the list as stored on the server
  const [draft, setDraft] = useState(null); // the list being edited
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [saveError, setSaveError] = useState({ message: "", details: [] });

  useEffect(() => {
    getLocations()
      .then((list) => {
        setSaved(list);
        setDraft(structuredClone(list));
      })
      .catch((error) => setLoadError(getErrorMessage(error)));
  }, []);

  const isDirty = draft && saved && JSON.stringify(draft) !== JSON.stringify(saved);

  // Warn before closing the tab with unsaved changes
  useEffect(() => {
    if (!isDirty) return;
    const warn = (event) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  // Change a copy of the list (React state must not be changed in place)
  const edit = (change) => {
    setNotice("");
    setSaveError({ message: "", details: [] });
    setDraft((current) => {
      const copy = structuredClone(current);
      change(copy);
      return copy;
    });
  };

  const save = async () => {
    setSaving(true);
    setNotice("");
    setSaveError({ message: "", details: [] });
    try {
      const list = await saveLocations(draft);
      setSaved(list);
      setDraft(structuredClone(list));
      setNotice("Locations saved. Property forms and filters now use the new list.");
    } catch (error) {
      setSaveError({
        message: getErrorMessage(error),
        details: error.response?.data?.details?.map((d) => (d.field === "locations" ? d.message : `${d.field}: ${d.message}`)) ?? [],
      });
    } finally {
      setSaving(false);
    }
  };

  const discard = () => {
    setDraft(structuredClone(saved));
    setSaveError({ message: "", details: [] });
  };

  if (loadError) return <Alert>{loadError}</Alert>;
  if (!draft) {
    return (
      <p className="flex items-center gap-2 text-muted" role="status">
        <Spinner size={18} /> Loading locations…
      </p>
    );
  }

  return (
    <>
      {!embedded && (
        <PageHeader
          title="Locations"
          subtitle="Cities, societies, phases and blocks. Property forms and website filters use this list."
        />
      )}

      <div className="flex max-w-4xl flex-col gap-5">
        <Alert tone="success">{notice}</Alert>
        {saveError.message && (
          <Alert>
            {saveError.message}
            {saveError.details.length > 0 && (
              <ul className="mt-1 list-disc pl-5">
                {saveError.details.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            )}
          </Alert>
        )}

        <Alert tone="info">
          Places used by a listing can't be removed or renamed. To fix a spelling, add the new name, move the listings to
          it, then remove the old one.
        </Alert>

        {draft.length === 0 && (
          <div className="rounded-[10px] border border-line bg-white p-8 text-center">
            <p className="font-semibold">No cities yet</p>
            <p className="mt-1 text-muted">Add the first city where the agency has listings.</p>
          </div>
        )}

        {draft.map((city, ci) => (
          <section key={city.city} className="rounded-[10px] border border-line bg-white p-5 sm:p-6" aria-label={city.city}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-semibold">{city.city}</h2>
              <button type="button" className={removeButton} onClick={() => edit((d) => d.splice(ci, 1))}>
                Remove city
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {city.societies.map((society, si) => {
                const removeSociety = () => edit((d) => d[ci].societies.splice(si, 1));
                return (
                  <div key={society.name} className="rounded-lg border border-line-soft bg-subtle/60 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-[16px] font-semibold">{society.name}</h3>
                      <button type="button" className={removeButton} onClick={removeSociety} aria-label={`Remove society ${society.name}`}>
                        Remove
                      </button>
                    </div>

                    {/* A society has phases (with blocks inside), OR blocks directly */}
                    {society.phases.length > 0 ? (
                      <div className="mt-2 flex flex-col gap-3">
                        {society.phases.map((phase, pi) => (
                          <div key={phase.name} className="rounded-md border border-line bg-white p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="font-semibold">{phase.name}</p>
                              <button
                                type="button"
                                className={removeButton}
                                onClick={() => edit((d) => d[ci].societies[si].phases.splice(pi, 1))}
                                aria-label={`Remove ${phase.name} of ${society.name}`}
                              >
                                Remove phase
                              </button>
                            </div>
                            <div className="mt-1.5 flex flex-col gap-2">
                              <BlockChips
                                blocks={phase.blocks}
                                where={`${society.name} ${phase.name}`}
                                onRemove={(block) =>
                                  edit((d) => {
                                    const p = d[ci].societies[si].phases[pi];
                                    p.blocks = p.blocks.filter((b) => b !== block);
                                  })
                                }
                              />
                              <AddRow
                                compact
                                label={`Add block to ${society.name} ${phase.name}`}
                                placeholder="New block"
                                existing={phase.blocks}
                                onAdd={(name) => edit((d) => d[ci].societies[si].phases[pi].blocks.push(name))}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-2 flex flex-col gap-2">
                        <BlockChips
                          blocks={society.blocks}
                          where={society.name}
                          onRemove={(block) =>
                            edit((d) => {
                              const s = d[ci].societies[si];
                              s.blocks = s.blocks.filter((b) => b !== block);
                            })
                          }
                        />
                        <AddRow
                          compact
                          label={`Add block to ${society.name}`}
                          placeholder="New block"
                          existing={society.blocks}
                          onAdd={(name) => edit((d) => d[ci].societies[si].blocks.push(name))}
                        />
                      </div>
                    )}

                    {society.blocks.length === 0 ? (
                      <div className="mt-3">
                        <AddRow
                          compact
                          label={`Add phase to ${society.name}`}
                          placeholder="New phase"
                          existing={society.phases.map((p) => p.name)}
                          onAdd={(name) => edit((d) => d[ci].societies[si].phases.push({ name, blocks: [] }))}
                        />
                      </div>
                    ) : (
                      <p className="mt-2 text-[12px] text-muted">
                        To use phases here, first remove the blocks above (blocks then go inside each phase).
                      </p>
                    )}
                  </div>
                );
              })}

              <AddRow
                label={`Add society to ${city.city}`}
                placeholder={`New society or area in ${city.city}`}
                existing={city.societies.map((s) => s.name)}
                onAdd={(name) => edit((d) => d[ci].societies.push({ name, phases: [], blocks: [] }))}
              />
            </div>
          </section>
        ))}

        <section className="rounded-[10px] border border-dashed border-btn-line bg-white p-5">
          <h2 className="mb-3 text-lg font-semibold">Add a city</h2>
          <AddRow
            label="Add city"
            placeholder="City name, e.g. Rawalpindi"
            existing={draft.map((c) => c.city)}
            onAdd={(name) => edit((d) => d.push({ city: name, societies: [] }))}
          />
        </section>

        {/* Save bar */}
        <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-end gap-2.5 border-t border-line bg-dash/95 px-4 py-3 sm:mx-0 sm:rounded-[10px] sm:border sm:bg-white sm:px-5">
          <p className="mr-auto text-[13px] text-muted" role="status">
            {isDirty ? "You have unsaved changes." : "All changes saved."}
          </p>
          <Button variant="secondary" onClick={discard} disabled={!isDirty || saving}>
            Discard changes
          </Button>
          <Button onClick={save} loading={saving} disabled={!isDirty}>
            Save changes
          </Button>
        </div>
      </div>
    </>
  );
}
