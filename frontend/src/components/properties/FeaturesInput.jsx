import { useState } from "react";
import { COMMON_FEATURES } from "../../utils/property.js";
import Button from "../ui/Button.jsx";

// Features as chips: tap a common one to add/remove it, or type your own
export default function FeaturesInput({ value = [], onChange, suggestions = COMMON_FEATURES }) {
  const [custom, setCustom] = useState("");

  const toggle = (feature) =>
    onChange(value.includes(feature) ? value.filter((f) => f !== feature) : [...value, feature]);

  const addCustom = () => {
    const feature = custom.trim().slice(0, 60);
    if (feature && !value.some((f) => f.toLowerCase() === feature.toLowerCase()) && value.length < 30) {
      onChange([...value, feature]);
    }
    setCustom("");
  };

  const extra = value.filter((f) => !suggestions.includes(f));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Common features">
        {[...suggestions, ...extra].map((feature) => {
          const selected = value.includes(feature);
          return (
            <button
              key={feature}
              type="button"
              aria-pressed={selected}
              onClick={() => toggle(feature)}
              className={`min-h-11 cursor-pointer rounded-full border px-4 text-[13px] font-medium ${
                selected ? "border-primary bg-primary text-white" : "border-field bg-white text-ink-soft hover:border-primary"
              }`}
            >
              {selected ? "✓ " : ""}
              {feature}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="custom-feature">
          Add another feature
        </label>
        <input
          id="custom-feature"
          value={custom}
          maxLength={60}
          onChange={(event) => setCustom(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault(); // Enter adds the feature instead of submitting the form
              addCustom();
            }
          }}
          placeholder="Another feature, e.g. Double kitchen"
          className="min-h-11 flex-[1_1_220px] rounded-md border border-field bg-white px-3.5 text-[15px]"
        />
        <Button variant="secondary" onClick={addCustom} disabled={!custom.trim()}>
          Add
        </Button>
      </div>
    </div>
  );
}
