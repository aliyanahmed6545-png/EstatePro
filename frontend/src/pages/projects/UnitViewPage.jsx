import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import useAuth from "../../hooks/useAuth.js";
import { getUnit, updateUnit, updateUnitPublication, assignUnit, deleteUnit, UNIT_PHOTO_API } from "../../services/projectService.js";
import { listAgents } from "../../services/agentService.js";
import { getErrorMessage } from "../../services/api.js";
import { formatDateTime } from "../../utils/format.js";
import {
  PURPOSE_LABELS,
  AVAILABILITY_LABELS,
  AVAILABILITY_TONES,
  AVAILABILITY_OPTIONS,
  PUBLICATION_LABELS,
  PUBLICATION_TONES,
  formatLocation,
  thumbnailUrl,
} from "../../utils/property.js";
import { UNIT_TYPE_LABELS, MAX_UNIT_IMAGES, floorLabel, formatUnitPrice, formatSize, isPlotUnit, unitName } from "../../utils/project.js";
import Badge from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import SelectField from "../../components/ui/SelectField.jsx";
import TextAreaField from "../../components/ui/TextAreaField.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import FormSection from "../../components/properties/FormSection.jsx";
import PhotoManager from "../../components/properties/PhotoManager.jsx";

function Facts({ items }) {
  return (
    <dl className="grid gap-x-6 gap-y-3.5 text-[14px] sm:grid-cols-2">
      {items
        .filter(([, value]) => value !== null && value !== undefined && value !== "")
        .map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-[12px] text-muted">{label}</dt>
            <dd className="break-words font-medium">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

// /admin/units/:id and /agent/units/:id
// Admin: everything. Assigned Agent: sees the unit and its project, changes availability and description only.
export default function UnitViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const flash = location.state?.notice ?? "";
  const { user } = useAuth();
  const isAdmin = user.role === "admin";
  const base = isAdmin ? "/admin/units" : "/agent/units";

  const [unit, setUnit] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState(flash);
  const [actionError, setActionError] = useState({ message: "", details: [] });
  const [busy, setBusy] = useState("");
  const [confirm, setConfirm] = useState(null);
  const [showPhotos, setShowPhotos] = useState(false);
  const [agents, setAgents] = useState([]);
  const [agentChoice, setAgentChoice] = useState("");
  const [quick, setQuick] = useState({ availabilityStatus: "", description: "" });

  useEffect(() => setNotice(flash), [location.key, flash]);

  useEffect(() => {
    const c = new AbortController();
    getUnit(id, { signal: c.signal })
      .then(setUnit)
      .catch((e) => e.name !== "CanceledError" && setLoadError(e.response?.status === 404 ? "notfound" : getErrorMessage(e)));
    return () => c.abort();
  }, [id]);

  useEffect(() => {
    if (!unit) return;
    setQuick({ availabilityStatus: unit.availabilityStatus, description: unit.description ?? "" });
    setAgentChoice(unit.assignedAgent?._id ?? "");
  }, [unit]);

  useEffect(() => {
    if (!isAdmin) return;
    listAgents({ status: "active", limit: 100 })
      .then(({ agents: list }) => setAgents(list))
      .catch(() => setAgents([]));
  }, [isAdmin]);

  const run = async (name, action, message) => {
    setBusy(name);
    setNotice("");
    setActionError({ message: "", details: [] });
    try {
      setUnit(await action());
      setNotice(message);
      setConfirm(null);
    } catch (error) {
      setActionError({ message: getErrorMessage(error), details: error.response?.data?.details?.map((d) => d.message) ?? [] });
      setConfirm(null);
    } finally {
      setBusy("");
    }
  };

  const remove = async () => {
    setBusy("delete");
    try {
      await deleteUnit(id);
      navigate(`/admin/projects/${unit.projectId._id}`, { replace: true, state: { notice: `${unit.referenceCode} was deleted.` } });
    } catch (error) {
      setActionError({ message: getErrorMessage(error), details: [] });
      setConfirm(null);
      setBusy("");
    }
  };

  if (loadError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert>{loadError === "notfound" ? "This unit doesn't exist or isn't assigned to you." : loadError}</Alert>
        <Link to={isAdmin ? "/admin/projects" : "/agent/units"} className="font-semibold text-primary">
          {isAdmin ? "Back to projects" : "Back to my units"}
        </Link>
      </div>
    );
  }
  if (!unit) {
    return (
      <p className="flex items-center gap-2 text-muted" role="status">
        <Spinner size={18} /> Loading unit…
      </p>
    );
  }

  const u = unit;
  const project = u.projectId;
  const status = u.publicationStatus;
  const projectLive = project.publicationStatus === "published";
  const quickChanged = quick.availabilityStatus !== u.availabilityStatus || quick.description.trim() !== (u.description ?? "");
  const photos = u.images.length ? u.images : [];

  return (
    <>
      <Link
        to={isAdmin ? `/admin/projects/${project._id}` : "/agent/units"}
        className="mb-3 inline-flex min-h-11 items-center text-[13px] font-semibold text-primary"
      >
        ← {isAdmin ? project.projectName : "My project units"}
      </Link>

      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] text-muted">
            <span className="font-semibold tabular-nums text-ink-soft">{u.referenceCode}</span> · {UNIT_TYPE_LABELS[u.unitType]} · {PURPOSE_LABELS[u.purpose]}
          </p>
          <h1 className="mt-1 break-words text-[26px] font-bold">{unitName(u)}</h1>
          <p className="break-words text-muted">
            in{" "}
            {isAdmin ? (
              <Link to={`/admin/projects/${project._id}`} className="font-semibold text-primary">
                {project.projectName}
              </Link>
            ) : (
              <span className="font-semibold text-ink-soft">{project.projectName}</span>
            )}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5" data-testid="unit-badges">
            <Badge tone={AVAILABILITY_TONES[u.availabilityStatus]}>{AVAILABILITY_LABELS[u.availabilityStatus]}</Badge>
            <Badge tone={PUBLICATION_TONES[status]}>{PUBLICATION_LABELS[status]}</Badge>
          </div>
        </div>
        {isAdmin && (
          <Link
            to={`/admin/units/${id}/edit`}
            className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-white no-underline hover:bg-primary-dark hover:no-underline"
          >
            Edit unit
          </Link>
        )}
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
        <div className="flex min-w-0 flex-col gap-5">
          {photos.length > 0 ? (
            <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="Unit photos">
              {photos.map((img) => (
                <li key={img._id} className="shrink-0">
                  <img src={thumbnailUrl(img.url, 480)} alt="" className="h-40 w-56 rounded-[10px] bg-photo object-cover sm:h-48 sm:w-72" />
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-[10px] bg-photo px-4 py-6 text-center text-muted">No unit photos. The website shows the project's cover photo.</p>
          )}
          {isAdmin &&
            (showPhotos ? (
              <FormSection title="Photos" description="Changes are saved immediately.">
                <PhotoManager
                  propertyId={u._id}
                  images={u.images}
                  onImagesChange={(images) => setUnit((cur) => ({ ...cur, images }))}
                  isPublished={false}
                  api={UNIT_PHOTO_API}
                  max={MAX_UNIT_IMAGES}
                  noun="unit"
                />
                <Button variant="link" className="mt-2" onClick={() => setShowPhotos(false)}>
                  Done
                </Button>
              </FormSection>
            ) : (
              <div>
                <Button variant="secondary" onClick={() => setShowPhotos(true)}>
                  {u.images.length ? "Add or manage photos" : "Add photos"}
                </Button>
              </div>
            ))}

          <FormSection title="Details">
            <p className="mb-4 text-[24px] font-bold tabular-nums text-primary">
              {formatUnitPrice(u)}
              {u.isNegotiable && <span className="ml-2 text-[13px] font-medium text-muted">Negotiable</span>}
            </p>
            <Facts
              items={[
                ["Location (from the project)", formatLocation(project.location, { withCity: true })],
                ["Floor", isPlotUnit(u.unitType) ? null : floorLabel(u.floor) || "—"],
                ["Block / tower", u.block],
                ["Size", u.area?.value ? `${formatSize(u.area)}${u.areaSqft ? ` (${u.areaSqft.toLocaleString("en-PK")} sq ft)` : ""}` : "Not entered"],
                ["Bedrooms", u.bedrooms],
                ["Bathrooms", u.bathrooms],
                ["Installments", u.installmentAvailable ? u.installmentNote || "Available" : null],
              ]}
            />
            {u.description && <p className="mt-4 whitespace-pre-line text-ink-soft">{u.description}</p>}
            {u.features?.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2">
                {u.features.map((f) => (
                  <li key={f} className="rounded-full border border-line bg-subtle px-3 py-1 text-[13px]">
                    {f}
                  </li>
                ))}
              </ul>
            )}
          </FormSection>
        </div>

        <div className="flex flex-col gap-5">
          <FormSection title="Quick update" description={isAdmin ? undefined : "As the assigned agent you can change these two things."}>
            <form
              className="flex flex-col gap-3"
              data-testid="unit-quick-update"
              onSubmit={(e) => {
                e.preventDefault();
                const changes = {};
                if (quick.availabilityStatus !== u.availabilityStatus) changes.availabilityStatus = quick.availabilityStatus;
                if (quick.description.trim() !== (u.description ?? "")) changes.description = quick.description.trim();
                run("quick", () => updateUnit(id, changes), "Unit updated.");
              }}
            >
              <SelectField label="Availability" options={AVAILABILITY_OPTIONS} value={quick.availabilityStatus} onChange={(e) => setQuick((q) => ({ ...q, availabilityStatus: e.target.value }))} />
              <TextAreaField
                label="Description"
                rows={4}
                maxLength={5000}
                value={quick.description}
                onChange={(e) => setQuick((q) => ({ ...q, description: e.target.value }))}
              />
              <Button type="submit" loading={busy === "quick"} disabled={!quickChanged || Boolean(busy)}>
                Save update
              </Button>
            </form>
          </FormSection>

          {isAdmin && (
            <FormSection title="Website">
              <p className="mb-3 text-[13px] text-muted">
                {status === "published" ? "Visible on the website." : status === "archived" ? "Hidden from the website. Kept for records." : "Draft: only staff can see it."}
                {!projectLive && status !== "published" && " The project must be published first."}
              </p>
              <div className="flex flex-col gap-2">
                {status !== "published" && (
                  <Button loading={busy === "published"} disabled={Boolean(busy) || !projectLive} onClick={() => run("published", () => updateUnitPublication(id, "published"), "Published. It is now visible on the website.")}>
                    {status === "archived" ? "Restore and publish" : "Publish"}
                  </Button>
                )}
                {status === "published" && (
                  <Button variant="secondary" loading={busy === "draft"} disabled={Boolean(busy)} onClick={() => run("draft", () => updateUnitPublication(id, "draft"), "Unpublished. It is now a draft.")}>
                    Unpublish (back to draft)
                  </Button>
                )}
                {status === "archived" && (
                  <Button variant="secondary" loading={busy === "draft"} disabled={Boolean(busy)} onClick={() => run("draft", () => updateUnitPublication(id, "draft"), "Restored as a draft.")}>
                    Restore as draft
                  </Button>
                )}
                {status !== "archived" && (
                  <Button variant="danger" disabled={Boolean(busy)} onClick={() => setConfirm("archive")}>
                    Archive
                  </Button>
                )}
                {status !== "published" && (
                  <Button variant="danger" disabled={Boolean(busy)} onClick={() => setConfirm("delete")}>
                    Delete permanently
                  </Button>
                )}
              </div>
            </FormSection>
          )}

          {isAdmin ? (
            <FormSection title="Agent">
              <div className="flex flex-col gap-2.5">
                <SelectField
                  label="Assigned agent"
                  options={[{ value: "", label: "Unassigned" }, ...agents.map((a) => ({ value: a._id, label: a.name }))]}
                  value={agentChoice}
                  onChange={(e) => setAgentChoice(e.target.value)}
                />
                <Button
                  variant="secondary"
                  loading={busy === "assign"}
                  disabled={Boolean(busy) || agentChoice === (u.assignedAgent?._id ?? "")}
                  onClick={() => run("assign", () => assignUnit(id, agentChoice || null), agentChoice ? "Agent assigned." : "Agent removed.")}
                >
                  Save agent
                </Button>
              </div>
            </FormSection>
          ) : null}

          <FormSection title="Record">
            <Facts
              items={[
                ["Assigned agent", u.assignedAgent?.name ?? "Unassigned"],
                ["Created", `${formatDateTime(u.createdAt)}${u.createdBy ? ` by ${u.createdBy.name}` : ""}`],
                ["Last updated", `${formatDateTime(u.updatedAt)}${u.updatedBy ? ` by ${u.updatedBy.name}` : ""}`],
                ["Web address", status === "published" && projectLive ? `/units/${u.slug}` : null],
              ]}
            />
          </FormSection>
        </div>
      </div>

      <ConfirmDialog
        open={confirm === "archive"}
        title={`Archive ${unitName(u)}?`}
        message="It is hidden from the website but kept with its leads and visits. You can publish it again later."
        confirmLabel="Archive"
        danger
        loading={busy === "archived"}
        onConfirm={() => run("archived", () => updateUnitPublication(id, "archived"), "Archived. It is hidden from the website.")}
        onClose={() => !busy && setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === "delete"}
        title={`Delete ${u.referenceCode} permanently?`}
        message={`${unitName(u)} and its photos are deleted for good. Units that were ever on the website, or have leads or visits, can only be archived.`}
        confirmLabel="Delete permanently"
        danger
        loading={busy === "delete"}
        onConfirm={remove}
        onClose={() => !busy && setConfirm(null)}
      />
    </>
  );
}
