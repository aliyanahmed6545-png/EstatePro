import ActivityLog from "../models/ActivityLog.js";

// Module 8 — the activity log without repeating code.
//
// 1. logActivity(...)  — one function that writes one row. It NEVER throws: if logging fails,
//    the user's real action (saving a lead, publishing a listing) must still succeed.
// 2. audit(action, entityType, describe) — a small route middleware. Put it in front of a
//    controller and it logs automatically AFTER a successful (2xx) response. The controller
//    code does not change at all:
//        router.patch("/:id/publication", audit("publish", "property", describeProperty), updatePublication)

export async function logActivity({ agencyId, actor = null, actorName, action, entityType, entityId = null, summary }) {
  try {
    if (!agencyId) return;
    await ActivityLog.create({
      agencyId,
      actor: actor?._id ?? actor,
      actorName: actorName ?? actor?.name,
      action,
      entityType,
      entityId,
      summary: String(summary || `${action} ${entityType}`).slice(0, 300),
    });
  } catch (err) {
    console.error("Activity log failed:", err.message); // never breaks the request
  }
}

export function audit(action, entityType, describe) {
  return (req, res, next) => {
    const sendJson = res.json.bind(res);
    res.json = (body) => {
      // Only successful responses are logged (a 400/403/404 did not change anything)
      if (res.statusCode >= 200 && res.statusCode < 300 && body?.success !== false) {
        let info = {};
        try {
          info = describe ? describe(body ?? {}, req) || {} : {};
        } catch {
          info = {};
        }
        logActivity({
          agencyId: req.agencyId,
          actor: req.user,
          action: info.action || action,
          entityType,
          entityId: info.id ?? (/^[a-f\d]{24}$/i.test(req.params?.id || "") ? req.params.id : null),
          summary: info.summary || `${action} ${entityType}`,
        });
      }
      return sendJson(body);
    };
    next();
  };
}

// ---- Ready-made "describe" helpers: turn a response body into a readable sentence ----

const label = {
  property: (p) => p && `${p.referenceCode} · ${p.title}`,
  lead: (l) => l && `${l.customerName}`,
  appointment: (a) => a && `visit with ${a.customerName}`,
  project: (p) => p && p.projectName,
  unit: (u) => u && `${u.referenceCode} · unit ${u.unitNumber}`,
  user: (u) => u && `${u.name} (${u.role ?? "agent"})`,
  portfolio: (i) => i && i.title,
  testimonial: (t) => t && `testimonial by ${t.customerName}`,
};

const VERBS = {
  create: "Created",
  update: "Updated",
  publish: "Changed website status of",
  assign: "Assigned",
  status: "Changed status of",
  delete: "Deleted",
  photos: "Updated photos of",
  note: "Added a note to",
  activate: "Changed account status of",
};

// describeWith("property", "property") → reads body.property and writes "Created EP-1042 · House…"
export function describeWith(kind, key, extra) {
  return (body, req) => {
    const doc = body[key];
    const name = label[kind](doc) || "";
    const tail = extra ? extra(doc, body, req) : "";
    return { id: doc?._id, name, tail };
  };
}

// Common "tails" (what changed)
export const tails = {
  publication: (doc) => doc?.publicationStatus && `now ${doc.publicationStatus}`,
  status: (doc) => doc?.status && `now ${String(doc.status).replace(/_/g, " ")}`,
  agent: (doc) => (doc?.assignedAgent ? `to ${doc.assignedAgent.name ?? "an agent"}` : "unassigned"),
  active: (doc) => (doc ? (doc.isActive ? "activated" : "deactivated") : ""),
  availability: (doc, body, req) => req.body?.availabilityStatus && `availability ${req.body.availabilityStatus}`,
};

// The full helper used in routes: audit + description in one call
export function track(action, kind, key = kind, extra) {
  const describe = describeWith(kind, key, extra);
  const entityType = kind === "user" ? "user" : kind;
  return audit(action, entityType, (body, req) => {
    const { id, name, tail } = describe(body, req);
    if (!name && body.message) return { id, summary: `${body.message} (${kind})` }; // e.g. deletes
    return { id, summary: `${VERBS[action] ?? action} ${name || `a ${kind}`}${tail ? ` — ${tail}` : ""}` };
  });
}
