import Spinner from "./Spinner.jsx";

const VARIANTS = {
  primary: "bg-primary text-white hover:bg-primary-dark",
  secondary: "border border-btn-line bg-white text-ink hover:bg-subtle",
  danger: "border border-error/30 bg-white text-error hover:bg-error-bg",
  link: "text-primary hover:underline px-1",
};

// All buttons are at least 44px high (min-h-11), the minimum touch target in CLAUDE.md.
export default function Button({
  variant = "primary",
  type = "button",
  loading = false,
  disabled = false,
  className = "",
  children,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
      {...props}
    >
      {loading && <Spinner size={16} />}
      {children}
    </button>
  );
}
