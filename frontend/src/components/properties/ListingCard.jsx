import { Link } from "react-router";
import {
  AVAILABILITY_LABELS,
  AVAILABILITY_TONES,
  PUBLICATION_LABELS,
  PUBLICATION_TONES,
  formatPrice,
} from "../../utils/property.js";
import Badge from "../ui/Badge.jsx";
import ListingThumbnail from "./ListingThumbnail.jsx";

const actionClass =
  "inline-flex min-h-11 flex-1 items-center justify-center rounded-md border border-line bg-white text-sm font-semibold text-primary no-underline hover:bg-subtle hover:no-underline";

// One listing as a card, used on phones instead of a wide table row (properties and plots).
// `children` = the extra lines that differ between properties and plots.
export default function ListingCard({ property: p, basePath, showAgent, children, className = "", selection }) {
  return (
    <li className={`p-4 ${className}`}>
      {/* Bulk selection (Admin): a 44px tap area with the checkbox */}
      {selection && (
        <label className="-ml-1 -mt-2 mb-1 flex min-h-11 w-fit cursor-pointer items-center gap-2 px-1 text-[13px] font-medium text-ink-soft">
          <input
            type="checkbox"
            className="size-[18px] accent-primary"
            checked={selection.selected}
            onChange={() => selection.onToggle(p._id)}
            aria-label={`Select ${p.referenceCode}`}
          />
          Select
        </label>
      )}
      <div className="flex gap-3">
        <ListingThumbnail property={p} />
        <div className="min-w-0 flex-1 text-[13px]">
          <Link to={`${basePath}/${p._id}`} className="block break-words text-[14px] font-semibold text-ink hover:text-primary">
            {p.title}
          </Link>
          {children}
          <p className="mt-1 font-semibold tabular-nums text-primary">{formatPrice(p)}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <Badge tone={AVAILABILITY_TONES[p.availabilityStatus]}>{AVAILABILITY_LABELS[p.availabilityStatus]}</Badge>
        <Badge tone={PUBLICATION_TONES[p.publicationStatus]}>{PUBLICATION_LABELS[p.publicationStatus]}</Badge>
        {p.isFeatured && <Badge tone="purple">Featured</Badge>}
      </div>

      {showAgent && (
        <p className="mt-2 text-[13px] text-muted">
          Agent:{" "}
          {p.assignedAgent?.name ? (
            <span className="text-ink">{p.assignedAgent.name}</span>
          ) : (
            <span className="font-semibold text-brass-text">Unassigned</span>
          )}
        </p>
      )}

      <div className="mt-3 flex gap-2">
        <Link to={`${basePath}/${p._id}`} className={actionClass}>
          View
        </Link>
        <Link to={`${basePath}/${p._id}/edit`} className={actionClass}>
          Edit
        </Link>
      </div>
    </li>
  );
}
