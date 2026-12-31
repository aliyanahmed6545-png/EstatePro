import { Link } from "react-router";
import { AVAILABILITY_LABELS, AVAILABILITY_TONES, PUBLICATION_LABELS, PUBLICATION_TONES } from "../../utils/property.js";
import { UNIT_TYPE_LABELS, floorLabel, formatUnitPrice, formatSize } from "../../utils/project.js";
import Badge from "../ui/Badge.jsx";

// Units of a project (Admin) or "My project units" (Agent). Cards on phones, table from md.
// showProject: add the project name (the agent's list mixes projects)
export default function UnitsTable({ units, base, showProject = false, showAgent = true, dimmed = false }) {
  const place = (u) => [floorLabel(u.floor), u.block && `Block ${u.block}`].filter(Boolean).join(" · ") || "—";
  return (
    <>
      <ul className={`divide-y divide-line-soft md:hidden ${dimmed ? "opacity-60" : ""}`} data-testid="unit-cards">
        {units.map((u) => (
          <li key={u._id} className="p-4 text-[13px]">
            <div className="flex items-start justify-between gap-3">
              <Link to={`${base}/${u._id}`} className="min-w-0 break-words text-[15px] font-semibold text-ink hover:text-primary">
                {UNIT_TYPE_LABELS[u.unitType]} {u.unitNumber}
              </Link>
              <Badge tone={AVAILABILITY_TONES[u.availabilityStatus]}>{AVAILABILITY_LABELS[u.availabilityStatus]}</Badge>
            </div>
            <p className="text-muted">
              {u.referenceCode} · {place(u)} · {formatSize(u.area)}
            </p>
            {showProject && u.projectId && <p className="break-words text-ink-soft">{u.projectId.projectName}</p>}
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className="font-semibold tabular-nums">{formatUnitPrice(u)}</span>
              <Badge tone={PUBLICATION_TONES[u.publicationStatus]}>{PUBLICATION_LABELS[u.publicationStatus]}</Badge>
            </div>
          </li>
        ))}
      </ul>
      <div className={`hidden overflow-x-auto md:block ${dimmed ? "opacity-60" : ""}`}>
        <table className="w-full border-collapse text-[13px]">
          <thead className="bg-subtle text-[11px] uppercase tracking-[0.05em] text-muted">
            <tr>
              {["Unit", showProject && "Project", "Floor / block", "Size", "Price", "Availability", "Website", showAgent && "Agent"]
                .filter(Boolean)
                .map((h) => (
                  <th key={h} scope="col" className="whitespace-nowrap border-b border-line-soft px-4 py-3 text-left font-semibold">
                    {h}
                  </th>
                ))}
            </tr>
          </thead>
          <tbody>
            {units.map((u) => (
              <tr key={u._id} className="border-b border-line-soft last:border-0">
                <td className="whitespace-nowrap px-4 py-2.5">
                  <Link to={`${base}/${u._id}`} className="inline-flex min-h-11 flex-col justify-center font-semibold text-ink hover:text-primary">
                    {UNIT_TYPE_LABELS[u.unitType]} {u.unitNumber}
                    <span className="font-normal text-muted">{u.referenceCode}</span>
                  </Link>
                </td>
                {showProject && <td className="px-4 py-2.5">{u.projectId?.projectName}</td>}
                <td className="whitespace-nowrap px-4 py-2.5">{place(u)}</td>
                <td className="whitespace-nowrap px-4 py-2.5">{formatSize(u.area)}</td>
                <td className="whitespace-nowrap px-4 py-2.5 tabular-nums">{formatUnitPrice(u)}</td>
                <td className="whitespace-nowrap px-4 py-2.5">
                  <Badge tone={AVAILABILITY_TONES[u.availabilityStatus]}>{AVAILABILITY_LABELS[u.availabilityStatus]}</Badge>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5">
                  <Badge tone={PUBLICATION_TONES[u.publicationStatus]}>{PUBLICATION_LABELS[u.publicationStatus]}</Badge>
                </td>
                {showAgent && <td className="whitespace-nowrap px-4 py-2.5">{u.assignedAgent?.name ?? <span className="text-muted">—</span>}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
