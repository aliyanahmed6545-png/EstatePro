import { useEffect, useState } from "react";
import { bulkAssign, listAgents } from "../../services/agentService.js";
import { getErrorMessage } from "../../services/api.js";
import Button from "../ui/Button.jsx";

// Shown while listings are selected (Admin). Stays at the bottom of the screen while scrolling.
// onDone(message) after a successful assign.
export default function BulkAssignBar({ selectedIds, onClear, onDone }) {
  const [agents, setAgents] = useState([]);
  const [target, setTarget] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    listAgents({ status: "active", limit: 100 })
      .then(({ agents }) => setAgents(agents))
      .catch(() => setAgents([]));
  }, []);

  if (selectedIds.length === 0) return null;

  const assign = async () => {
    setSaving(true);
    setError("");
    try {
      const agentId = target === "unassigned" ? null : target;
      const result = await bulkAssign(selectedIds, agentId);
      const name = agentId ? agents.find((a) => a._id === agentId)?.name : null;
      onDone(`${result.matched} listing${result.matched === 1 ? "" : "s"} ${name ? `assigned to ${name}` : "unassigned"}.`);
      setTarget("");
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="region"
      aria-label="Bulk assign"
      className="sticky bottom-3 z-10 mt-4 flex flex-wrap items-center gap-2.5 rounded-[10px] border border-primary bg-white p-3 shadow-lg"
    >
      <p className="basis-full font-semibold sm:basis-auto">
        {selectedIds.length} selected
      </p>
      <select
        aria-label="Assign to"
        value={target}
        onChange={(e) => setTarget(e.target.value)}
        className="min-h-11 min-w-0 flex-[1_1_180px] rounded-md border border-field bg-white px-3 text-sm sm:flex-none"
      >
        <option value="">Assign to…</option>
        {agents.map((a) => (
          <option key={a._id} value={a._id}>
            {a.name}
          </option>
        ))}
        <option value="unassigned">Nobody (unassign)</option>
      </select>
      <Button onClick={assign} loading={saving} disabled={!target}>
        Assign
      </Button>
      <Button variant="link" onClick={onClear} disabled={saving}>
        Clear selection
      </Button>
      {error && <p className="basis-full text-[13px] text-error">{error}</p>}
    </div>
  );
}
