import { useId } from "react";

// Label + input + error message. Works with React Hook Form:
//   <TextField label="Email" error={errors.email?.message} {...register("email")} />
// `trailing` puts an element inside the right edge of the input (e.g. a show-password button).
export default function TextField({ label, error, hint, trailing, className = "", ...inputProps }) {
  const id = useId();
  const messageId = `${id}-message`;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-[13px] font-medium text-ink-soft">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? messageId : undefined}
          className={`min-h-12 w-full rounded-md border bg-white px-3.5 text-[15px] text-ink placeholder:text-muted/70 disabled:bg-subtle disabled:text-muted ${
            error ? "border-error" : "border-field"
          } ${trailing ? "pr-12" : ""}`}
          {...inputProps}
        />
        {trailing && <div className="absolute inset-y-0 right-0.5 flex items-center">{trailing}</div>}
      </div>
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
