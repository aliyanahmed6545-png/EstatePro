const TONES = {
  error: "bg-error-bg text-error",
  success: "bg-success-bg text-success",
  info: "bg-chip-gray text-ink-soft",
};

// Message box, e.g. "Incorrect email or password." (design: StaffLogin)
export default function Alert({ tone = "error", children, className = "" }) {
  if (!children) return null;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-md px-3.5 py-2.5 text-[13px] ${TONES[tone]} ${className}`}
    >
      {children}
    </div>
  );
}
