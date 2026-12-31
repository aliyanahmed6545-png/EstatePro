import { useId } from "react";

// Label + multi-line text box (descriptions, notes)
export default function TextAreaField({ label, error, hint, className = "", rows = 5, ...props }) {
  const id = useId();
  const messageId = `${id}-message`;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-[13px] font-medium text-ink-soft">
        {label}
      </label>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? messageId : undefined}
        className={`w-full rounded-md border bg-white px-3.5 py-3 text-[15px] text-ink placeholder:text-muted/70 ${
          error ? "border-error" : "border-field"
        }`}
        {...props}
      />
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
