import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import useAuth from "../../hooks/useAuth.js";
import { getProperty, updatePublication, deleteProperty } from "../../services/propertyService.js";
import { getErrorMessage } from "../../services/api.js";
import { formatDateTime } from "../../utils/format.js";
import { formatPhone } from "../../utils/phone.js";
import {
  PROPERTY_TYPE_LABELS,
  PURPOSE_LABELS,
  AVAILABILITY_LABELS,
  AVAILABILITY_TONES,
  PUBLICATION_LABELS,
  PUBLICATION_TONES,
  formatPrice,
  formatArea,
  formatLocation,
  formatPkrDigits,
  coverImage,
  thumbnailUrl,
  isPlotType,
  plotTags,
  POSSESSION_LABELS,
  DEVELOPMENT_LABELS,
  PLOT_CATEGORY_LABELS,
} from "../../utils/property.js";
import useListingSection from "../../hooks/useListingSection.js";
import Badge from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import FormSection from "../../components/properties/FormSection.jsx";
import PhotoManager from "../../components/properties/PhotoManager.jsx";

function Gallery({ images }) {
  const [selectedId, setSelectedId] = useState(null);
  if (images.length === 0) {
    return (
      <div className="flex aspect-[16/9] items-center justify-center rounded-[10px] bg-photo text-muted">No photos yet</div>
    );
  }
  const selected = images.find((img) => img._id === selectedId) ?? coverImage({ images });
  return (
    <div className="flex flex-col gap-2.5">
      <img
        src={thumbnailUrl(selected.url, 1200)}
        alt="Selected photo"
        className="aspect-[16/9] w-full rounded-[10px] bg-photo object-cover"
      />
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((img, i) => (
            <button
              key={img._id}
              type="button"
              onClick={() => setSelectedId(img._id)}
              aria-label={`Show photo ${i + 1}`}
              aria-pressed={img._id === selected._id}
              className={`shrink-0 cursor-pointer overflow-hidden rounded-md border-2 ${
                img._id === selected._id ? "border-primary" : "border-transparent"
              }`}
            >
              <img src={thumbnailUrl(img.url, 160)} alt="" className="h-[60px] w-[80px] object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Facts({ items }) {
  return (
    <dl className="grid gap-x-6 gap-y-3.5 text-[14px] sm:grid-cols-2">
      {items
        .filter(([, value]) => value !== null && value !== undefined && value !== "")
        .map(([label, value]) => (
          <div key={label}>
            <dt className="text-[12px] text-muted">{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

// /admin/properties/:id and /agent/properties/:id
export default function PropertyViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const flash = useLocation().state?.notice ?? "";
  const { user } = useAuth();
  const isAdmin = user.role === "admin";
  const { basePath, isPlotSection } = useListingSection();

  const [property, setProperty] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState(flash);
  const [actionError, setActionError] = useState({ message: "", details: [] });
  const [busy, setBusy] = useState("");
  const [confirm, setConfirm] = useState(null); // "archive" | "delete"
  const [showPhotos, setShowPhotos] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getProperty(id, { signal: controller.signal })
      .then(setProperty)
      .catch((error) => {
        if (error.name !== "CanceledError") {
          setLoadError(error.response?.status === 404 ? "notfound" : getErrorMessage(error));
        }
      })
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [id]);

  const runAction = async (name, action, successMessage) => {
    setBusy(name);
    setNotice("");
    setActionError({ message: "", details: [] });
    try {
      const updated = await action();
      if (updated) setProperty(updated);
      setNotice(successMessage);
      setConfirm(null);
    } catch (error) {
      setActionError({
        message: getErrorMessage(error),
        details: error.response?.data?.details?.map((d) => d.message) ?? [],
      });
      setConfirm(null);
    } finally {
      setBusy("");
    }
  };

  const setPublication = (status, message) =>
    runAction(status, () => updatePublication(id, { publicationStatus: status }), message);

  const handleDelete = async () => {
    setBusy("delete");
    try {
      await deleteProperty(id);
      navigate(basePath, { replace: true, state: { notice: `${property.referenceCode} was deleted.` } });
    } catch (error) {
      setActionError({ message: getErrorMessage(error), details: [] });
      setConfirm(null);
      setBusy("");
    }
  };

  if (loading) {
    return (
      <p className="flex items-center gap-2 text-muted" role="status">
        <Spinner size={18} /> Loading property…
      </p>
    );
  }
  if (loadError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert>{loadError === "notfound" ? "This listing doesn't exist or isn't assigned to you." : loadError}</Alert>
        <Link to={basePath} className="font-semibold text-primary">
          Back to {isPlotSection ? "plots" : "properties"}
        </Link>
      </div>
    );
  }

  const p = property;
  const status = p.publicationStatus;
  // Admin can delete any listing that is not live on the website (draft or archived)
  const canDelete = isAdmin && status !== "published";
  const owner = p.ownerDetails;

  return (
    <>
      <Link to={basePath} className="mb-3 inline-flex min-h-11 items-center text-[13px] font-semibold text-primary">
        ← {isAdmin ? "All" : "My"} {isPlotSection ? "plots" : "properties"}
      </Link>

      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] text-muted">
            <span className="font-semibold tabular-nums text-ink-soft">{p.referenceCode}</span> ·{" "}
            {PROPERTY_TYPE_LABELS[p.propertyType]} · {PURPOSE_LABELS[p.purpose]}
          </p>
          <h1 className="mt-1 text-[26px] font-bold">{p.title}</h1>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge tone={AVAILABILITY_TONES[p.availabilityStatus]}>{AVAILABILITY_LABELS[p.availabilityStatus]}</Badge>
            <Badge tone={PUBLICATION_TONES[status]}>{PUBLICATION_LABELS[status]}</Badge>
            {p.isFeatured && <Badge tone="purple">Featured</Badge>}
          </div>
        </div>
        <Link
          to={`${basePath}/${id}/edit`}
          className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-white no-underline hover:bg-primary-dark hover:no-underline"
        >
          Edit property
        </Link>
      </div>

      <Alert tone="success" className="mb-4">
        {notice}
      </Alert>
      {actionError.message && (
        <Alert className="mb-4">
          {actionError.message}
          {actionError.details.length > 0 && (
            <ul className="mt-1 list-disc pl-5">
              {actionError.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
        </Alert>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* Main column */}
        <div className="flex min-w-0 flex-col gap-5">
          <Gallery images={p.images} />

          {/* Photos can be managed right here (Admin or the assigned Agent — the server checks) */}
          {showPhotos ? (
            <FormSection title="Photos" description="Changes are saved immediately.">
              <PhotoManager
                propertyId={p._id}
                images={p.images}
                onImagesChange={(images) => setProperty((current) => ({ ...current, images }))}
                isPublished={status === "published"}
              />
              <Button variant="link" className="mt-2" onClick={() => setShowPhotos(false)}>
                Done
              </Button>
            </FormSection>
          ) : (
            <div>
              <Button variant="secondary" onClick={() => setShowPhotos(true)}>
                {p.images.length === 0 ? "Add photos" : "Add or manage photos"}
              </Button>
            </div>
          )}

          <FormSection title="Details">
            <p className="mb-4 text-[24px] font-bold tabular-nums text-primary">
              {formatPrice(p)}
              {p.isNegotiable && <span className="ml-2 text-[13px] font-medium text-muted">Negotiable</span>}
            </p>
            <Facts
              items={[
                ["Location", formatLocation(p.location, { withCity: true })],
                ["Address", p.location.address],
                ["Size", p.area?.value ? `${formatArea(p.area)} (${p.areaSqft.toLocaleString("en-PK")} sq ft)` : "Not entered"],
                ...(isPlotType(p.propertyType) && p.plotDetails
                  ? [
                      ["Plot number", p.plotDetails.plotNumber],
                      ["Street", p.plotDetails.streetNumber],
                      ["Category", PLOT_CATEGORY_LABELS[p.plotDetails.plotCategory]],
                      ["Position", plotTags(p.plotDetails).join(" · ") || "Standard"],
                      ["Possession", POSSESSION_LABELS[p.plotDetails.possession]],
                      ["Development", DEVELOPMENT_LABELS[p.plotDetails.developmentStatus]],
                    ]
                  : [
                      ["Bedrooms", p.bedrooms],
                      ["Bathrooms", p.bathrooms],
                      ["Floors", p.floors],
                      ["Furnished", p.furnished ? "Yes" : "No"],
                    ]),
                ["Exact price", p.price ? `PKR ${formatPkrDigits(p.price)}` : null],
              ]}
            />
            {p.location.mapUrl && (
              <a
                href={p.location.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex min-h-11 items-center font-semibold text-primary"
              >
                Open in Google Maps
              </a>
            )}
          </FormSection>

          {(p.description || p.features.length > 0) && (
            <FormSection title="Description and features">
              {p.description && <p className="whitespace-pre-line text-ink-soft">{p.description}</p>}
              {p.features.length > 0 && (
                <ul className="mt-4 flex flex-wrap gap-2">
                  {p.features.map((f) => (
                    <li key={f} className="rounded-full border border-line bg-subtle px-3 py-1 text-[13px]">
                      {f}
                    </li>
                  ))}
                </ul>
              )}
            </FormSection>
          )}
        </div>

        {/* Side column */}
        <div className="flex flex-col gap-5">
          <FormSection
            title="Owner / seller"
            description="Private. Never shown on the website."
            tone="private"
          >
            {owner && (owner.name || owner.phone || owner.demandPrice || owner.notes) ? (
              <Facts
                items={[
                  ["Name", owner.name],
                  ["Phone", owner.phone ? <a href={`tel:+${owner.phone}`}>{formatPhone(owner.phone)}</a> : null],
                  ["Demand", owner.demandPrice ? `PKR ${formatPkrDigits(owner.demandPrice)}` : null],
                  ["Notes", owner.notes ? <span className="whitespace-pre-line font-normal">{owner.notes}</span> : null],
                ]}
              />
            ) : (
              <p className="text-muted">No owner details yet.</p>
            )}
          </FormSection>

          {isAdmin && (
            <FormSection title="Publishing">
              <p className="mb-3 text-[13px] text-muted">
                {status === "published"
                  ? "Visible on the public website."
                  : status === "archived"
                    ? "Hidden from the website. Kept for records."
                    : "Draft: only staff can see it."}
                {p.publishedAt && ` First published ${formatDateTime(p.publishedAt)}.`}
              </p>
              <div className="flex flex-col gap-2">
                {status !== "published" && (
                  <Button loading={busy === "published"} disabled={Boolean(busy)} onClick={() => setPublication("published", "Published. It is now visible on the website.")}>
                    {status === "archived" ? "Restore and publish" : "Publish"}
                  </Button>
                )}
                {status === "published" && (
                  <Button variant="secondary" loading={busy === "draft"} disabled={Boolean(busy)} onClick={() => setPublication("draft", "Unpublished. It is now a draft.")}>
                    Unpublish (back to draft)
                  </Button>
                )}
                <Button
                  variant="secondary"
                  loading={busy === "feature"}
                  disabled={Boolean(busy)}
                  onClick={() =>
                    runAction(
                      "feature",
                      () => updatePublication(id, { isFeatured: !p.isFeatured }),
                      p.isFeatured ? "Removed from featured." : "Marked as featured. Published featured listings appear on the homepage."
                    )
                  }
                >
                  {p.isFeatured ? "Remove from featured" : "Mark as featured"}
                </Button>
                {status !== "archived" && (
                  <Button variant="danger" disabled={Boolean(busy)} onClick={() => setConfirm("archive")}>
                    Archive
                  </Button>
                )}
                {canDelete && (
                  <Button variant="danger" disabled={Boolean(busy)} onClick={() => setConfirm("delete")}>
                    Delete permanently
                  </Button>
                )}
                {isAdmin && status === "published" && (
                  <p className="basis-full text-[13px] text-muted">To delete this listing, unpublish or archive it first.</p>
                )}
              </div>
            </FormSection>
          )}

          <FormSection title="Record">
            <Facts
              items={[
                ["Assigned agent", p.assignedAgent?.name ?? "Unassigned"],
                ["Created", `${formatDateTime(p.createdAt)}${p.createdBy ? ` by ${p.createdBy.name}` : ""}`],
                ["Last updated", `${formatDateTime(p.updatedAt)}${p.updatedBy ? ` by ${p.updatedBy.name}` : ""}`],
                ["Web address", status === "published" ? `/${isPlotType(p.propertyType) ? "plots" : "properties"}/${p.slug}` : null],
              ]}
            />
          </FormSection>
        </div>
      </div>

      <ConfirmDialog
        open={confirm === "archive"}
        title="Archive this property?"
        message="It will be hidden from the website but kept in the records. You can publish it again later."
        confirmLabel="Archive"
        danger
        loading={busy === "archived"}
        onConfirm={() => setPublication("archived", "Archived. It is hidden from the website.")}
        onClose={() => !busy && setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === "delete"}
        title={`Delete ${p.referenceCode} permanently?`}
        message={`${p.referenceCode} and all its photos will be deleted for good. This cannot be undone. To keep it in the records, archive it instead.`}
        confirmLabel="Delete permanently"
        danger
        loading={busy === "delete"}
        onConfirm={handleDelete}
        onClose={() => !busy && setConfirm(null)}
      />
    </>
  );
}
