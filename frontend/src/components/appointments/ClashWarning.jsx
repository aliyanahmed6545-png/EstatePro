import Button from "../ui/Button.jsx";

// Shown when the server answers 409 "CLASH": the agent already has a visit at that time.
// The Admin can pick another time, or schedule anyway (sends allowClash: true).
export default function ClashWarning({ clashes, busy, onConfirm }) {
  return (
    <div role="alert" className="rounded-md border border-brass/50 bg-chip-brass px-3.5 py-3 text-[13px] text-chip-brass-text" data-testid="clash-warning">
      <p className="font-semibold">This agent already has a visit at this time:</p>
      <ul className="mt-1 list-disc pl-5">
        {clashes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <p className="mt-2">Choose another time, or schedule anyway.</p>
      <Button variant="secondary" className="mt-2" loading={busy} onClick={onConfirm}>
        Schedule anyway
      </Button>
    </div>
  );
}
