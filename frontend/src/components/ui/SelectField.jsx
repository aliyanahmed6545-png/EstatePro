import { useId } from "react";

// Label + dropdown. options: [{ value, label }]
export default function SelectField({ label, error, hint, options, className = "", ...selectProps }) {
  const id = useId();
  const messageId = `${id}-message`;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-[13px] font-medium text-ink-soft">
        {label}
      </label>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? messageId : undefined}
        className={`min-h-12 w-full rounded-md border bg-white px-3 text-[15px] text-ink disabled:bg-subtle disabled:text-muted ${
          error ? "border-error" : "border-field"
        }`}
        {...selectProps}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error ? (
        <p id={messageId} className="text-[13px] text-error">
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="text-[13px] text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
