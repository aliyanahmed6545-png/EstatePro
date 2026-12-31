// A white card with a heading, used to split long forms and detail pages into clear parts
export default function FormSection({ title, description, children, className = "", tone = "default" }) {
  return (
    <section
      className={`rounded-[10px] border bg-white p-5 sm:p-6 ${tone === "private" ? "border-brass" : "border-line"} ${className}`}
    >
      <div className="mb-4">
        <h2 className="text-lg font-semibold">{title}</h2>
        {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
      </div>
      {children}
    </section>
  );
}

// Checkbox with a 44px touch area
export function CheckboxField({ label, hint, ...inputProps }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-2.5 py-2.5">
      <input type="checkbox" className="mt-0.5 size-[18px] shrink-0 accent-primary" {...inputProps} />
      <span>
        <span className="text-[14px] text-ink">{label}</span>
        {hint && <span className="block text-[13px] text-muted">{hint}</span>}
      </span>
    </label>
  );
}
