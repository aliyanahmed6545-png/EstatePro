import { useEffect, useId, useState } from "react";
import { listProperties } from "../../services/propertyService.js";
import { PROPERTY_TYPE_LABELS, formatPrice } from "../../utils/property.js";
import Button from "../ui/Button.jsx";
import Spinner from "../ui/Spinner.jsx";

// Choose which listing the customer asked about: type an EP code or a few words of the title.
// value = the chosen listing ({ _id, referenceCode, title, ... }) or null.
// The server checks again that the listing belongs to this agency (and, for Agents, to them).
export default function ListingPicker({ value, onChange, hint = "Leave empty for a general inquiry." }) {
  const id = useId();
  const [text, setText] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const q = text.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    const controller = new AbortController();
    const t = setTimeout(() => {
      setLoading(true);
      listProperties({ search: q, limit: 6, sort: "updated" }, { signal: controller.signal })
        .then(({ properties }) => setResults(properties))
        .catch(() => setResults([]))
        .finally(() => !controller.signal.aborted && setLoading(false));
    }, 300);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [text]);

  if (value) {
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium text-ink-soft">Listing</span>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-field bg-subtle px-3.5 py-2">
          <p className="min-w-0 break-words">
            <span className="font-semibold">{value.referenceCode}</span> · {value.title}
          </p>
          <Button variant="link" onClick={() => onChange(null)}>
            Change
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-ink-soft">
        Listing (optional)
      </label>
      <input
        id={id}
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Type an EP code or title, e.g. 1042"
        className="min-h-12 w-full rounded-md border border-field bg-white px-3.5 text-[15px]"
      />
      {loading && (
        <p className="flex items-center gap-2 text-[13px] text-muted" role="status">
          <Spinner size={14} /> Searching…
        </p>
      )}
      {results.length > 0 && (
        <ul className="divide-y divide-line-soft rounded-md border border-line bg-white" aria-label="Matching listings">
          {results.map((p) => (
            <li key={p._id}>
              <button
                type="button"
                onClick={() => {
                  onChange(p);
                  setText("");
                }}
                className="flex min-h-11 w-full cursor-pointer flex-col items-start px-3.5 py-2 text-left hover:bg-subtle"
              >
                <span className="font-semibold">
                  {p.referenceCode} · {p.title}
                </span>
                <span className="text-[13px] text-muted">
                  {PROPERTY_TYPE_LABELS[p.propertyType]} · {formatPrice(p)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!loading && text.trim().length >= 2 && results.length === 0 && <p className="text-[13px] text-muted">No listing matches “{text.trim()}”.</p>}
      <p className="text-[13px] text-muted">{hint}</p>
    </div>
  );
}
