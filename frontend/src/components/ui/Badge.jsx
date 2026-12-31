const TONES = {
  green: "bg-chip-green text-chip-green-text",
  brass: "bg-chip-brass text-chip-brass-text",
  blue: "bg-chip-blue text-chip-blue-text",
  purple: "bg-chip-purple text-chip-purple-text",
  gray: "bg-chip-gray text-chip-gray-text",
};

// Status chip from the dashboard design ("New", "Confirmed", "Active"...)
export default function Badge({ tone = "gray", children }) {
  return (
    <span className={`inline-block rounded px-2.5 py-0.5 text-xs font-semibold ${TONES[tone]}`}>{children}</span>
  );
}
