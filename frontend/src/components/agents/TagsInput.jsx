import { useId, useState } from "react";
import Button from "../ui/Button.jsx";

// A list of short texts as chips (specialties, areas covered).
// Tap a suggestion to add/remove it, or type your own and press Add / Enter.
export default function TagsInput({ label, hint, value = [], onChange, suggestions = [], max = 10, maxLength = 40, placeholder }) {
  const id = useId();
  const [text, setText] = useState("");
  const has = (tag) => value.some((v) => v.toLowerCase() === tag.toLowerCase());

  const add = (raw) => {
    const tag = raw.trim().slice(0, maxLength);
    if (tag && !has(tag) && value.length < max) onChange([...value, tag]);
  };
  const remove = (tag) => onChange(value.filter((v) => v !== tag));

  const unusedSuggestions = suggestions.filter((s) => !has(s));

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-[13px] font-medium text-ink-soft">
        {label}
      </label>

      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label={`Chosen ${label.toLowerCase()}`}>
          {value.map((tag) => (
            <li key={tag} className="flex items-center rounded-full border border-primary bg-primary pl-3.5 text-[13px] font-medium text-white">
              {tag}
              <button
                type="button"
                onClick={() => remove(tag)}
                aria-label={`Remove ${tag}`}
                className="ml-0.5 inline-flex size-11 cursor-pointer items-center justify-center rounded-full hover:bg-white/15"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}

      {unusedSuggestions.length > 0 && value.length < max && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Suggested ${label.toLowerCase()}`}>
          {unusedSuggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => add(s)}
              className="min-h-11 cursor-pointer rounded-full border border-field bg-white px-3.5 text-[13px] text-ink-soft hover:border-primary"
            >
              + {s}
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <input
          id={id}
          value={text}
          maxLength={maxLength}
          disabled={value.length >= max}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault(); // add the tag instead of submitting the form
              add(text);
              setText("");
            }
          }}
          placeholder={value.length >= max ? `Maximum ${max} reached` : placeholder}
          className="min-h-11 min-w-0 flex-1 rounded-md border border-field bg-white px-3.5 text-[15px] disabled:bg-subtle"
        />
        <Button
          variant="secondary"
          disabled={!text.trim() || value.length >= max}
          onClick={() => {
            add(text);
            setText("");
          }}
        >
          Add
        </Button>
      </div>
      {hint && <p className="text-[13px] text-muted">{hint}</p>}
    </div>
  );
}
