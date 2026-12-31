import Spinner from "./Spinner.jsx";

export default function FullPageSpinner({ label = "Loading…" }) {
  return (
    <div className="flex min-h-screen items-center justify-center gap-3 bg-dash text-muted" role="status">
      <Spinner size={24} className="text-primary" />
      <span>{label}</span>
    </div>
  );
}
