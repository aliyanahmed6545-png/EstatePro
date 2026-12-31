import { useEffect, useState } from "react";
import Modal from "../ui/Modal.jsx";
import Button from "../ui/Button.jsx";
import Alert from "../ui/Alert.jsx";
import Spinner from "../ui/Spinner.jsx";
import { getAgent, listAgents, setAgentStatus, deleteAgent } from "../../services/agentService.js";
import { getErrorMessage } from "../../services/api.js";

const TEXT = {
  deactivate: {
    title: "Deactivate agent?",
    intro: (name) => `${name} will be logged out at once, can't log in, and disappears from the website until reactivated.`,
    button: "Deactivate",
  },
  delete: {
    title: "Delete agent permanently?",
    intro: (name) => `${name}'s account and photo will be deleted for good. This cannot be undone. To keep their history, deactivate instead.`,
    button: "Delete permanently",
  },
};

// Deactivate (mode="deactivate") or delete (mode="delete") an agent. If they still have listings or leads (Module 6),
// the Admin must choose: move them to another active agent, or leave them unassigned.
// Open visits (Module 7) can only be moved: a visit always needs an agent.
// agent = { _id, name }. onDone({ agent, moved, movedLeads, movedVisits }) after success.
export default function DeactivateAgentDialog({ agent, onClose, onDone, mode = "deactivate" }) {
  const text = TEXT[mode];
  const open = Boolean(agent);
  const [count, setCount] = useState(null); // listings; null = loading
  const [leadCount, setLeadCount] = useState(0);
  const [visitCount, setVisitCount] = useState(0); // open visits (Module 7): these can only be moved, never unassigned
  const [others, setOthers] = useState([]);
  const [choice, setChoice] = useState("move"); // "move" | "unassign"
  const [target, setTarget] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!agent) return;
    setCount(null);
    setError("");
    setChoice("move");
    setTarget("");
    Promise.all([getAgent(agent._id), listAgents({ status: "active", limit: 100 })])
      .then(([fresh, { agents }]) => {
        setCount(fresh.listingCounts?.total ?? 0);
        setLeadCount(fresh.leadCounts?.total ?? 0);
        setVisitCount(fresh.visitCounts?.open ?? 0);
        setOthers(agents.filter((a) => a._id !== agent._id));
      })
      .catch((e) => {
        setCount(0);
        setError(getErrorMessage(e));
      });
  }, [agent]);

  const needsChoice = count > 0 || leadCount > 0 || visitCount > 0;
  // "2 assigned listings, 3 leads and 1 upcoming visit"
  const parts = [
    count > 0 && `${count} assigned listing${count === 1 ? "" : "s"}`,
    leadCount > 0 && `${leadCount} lead${leadCount === 1 ? "" : "s"}`,
    visitCount > 0 && `${visitCount} upcoming visit${visitCount === 1 ? "" : "s"}`,
  ].filter(Boolean);
  const what = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0];
  const mustMove = visitCount > 0; // a visit always needs an agent
  const canConfirm = count !== null && (!needsChoice || (choice === "unassign" && !mustMove) || target);

  const confirm = async () => {
    setSaving(true);
    setError("");
    try {
      const reassignTo = !needsChoice ? undefined : choice === "unassign" ? null : target;
      if (mode === "delete") {
        const { moved, movedLeads, movedVisits } = await deleteAgent(agent._id, reassignTo);
        onDone({ agent, moved, movedLeads, movedVisits });
      } else {
        onDone(await setAgentStatus(agent._id, false, reassignTo));
      }
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} title={text.title} onClose={() => !saving && onClose()} width="max-w-md">
      {open && (
        <div className="flex flex-col gap-4">
          <p className="text-ink-soft">{text.intro(agent.name)}</p>

          {count === null ? (
            <p className="flex items-center gap-2 text-muted" role="status">
              <Spinner size={16} /> Checking their listings, leads and visits…
            </p>
          ) : needsChoice ? (
            <fieldset className="flex flex-col gap-2 rounded-md border border-brass bg-chip-brass/40 p-3.5">
              <legend className="px-1 font-semibold text-ink">
                {agent.name} has {what}
              </legend>
              <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
                <input type="radio" name="reassign" className="size-[18px] accent-primary" checked={choice === "move"} onChange={() => setChoice("move")} />
                Move them to another agent
              </label>
              {choice === "move" && (
                <select
                  aria-label="New agent"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  className="min-h-11 w-full rounded-md border border-field bg-white px-3 text-sm"
                >
                  <option value="">{others.length ? "Choose an agent" : "No other active agents"}</option>
                  {others.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.name} ({a.listingCounts?.total ?? 0} listings)
                    </option>
                  ))}
                </select>
              )}
              {mustMove ? (
                <p className="text-[13px] text-ink-soft">Upcoming visits need an agent, so choose who takes over.</p>
              ) : (
                <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
                  <input type="radio" name="reassign" className="size-[18px] accent-primary" checked={choice === "unassign"} onChange={() => setChoice("unassign")} />
                  Leave them unassigned for now
                </label>
              )}
            </fieldset>
          ) : (
            <p className="text-muted">They have no assigned listings or leads.</p>
          )}

          <Alert>{error}</Alert>
          <div className="flex flex-wrap justify-end gap-2.5">
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirm} loading={saving} disabled={!canConfirm}>
              {text.button}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
