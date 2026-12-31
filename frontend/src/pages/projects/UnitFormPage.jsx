import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { getProject, getUnit, createUnit, updateUnit, updateUnitPublication, assignUnit, UNIT_PHOTO_API } from "../../services/projectService.js";
import { listAgents } from "../../services/agentService.js";
import { getErrorMessage } from "../../services/api.js";
import { PURPOSE_OPTIONS, AVAILABILITY_OPTIONS, AREA_UNIT_OPTIONS, formatPkrDigits } from "../../utils/property.js";
import { UNIT_TYPE_OPTIONS, FLOOR_OPTIONS, COMMON_UNIT_FEATURES, MAX_UNIT_IMAGES, isPlotUnit, unitName } from "../../utils/project.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import TextField from "../../components/ui/TextField.jsx";
import SelectField from "../../components/ui/SelectField.jsx";
import TextAreaField from "../../components/ui/TextAreaField.jsx";
import Button from "../../components/ui/Button.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import FormSection, { CheckboxField } from "../../components/properties/FormSection.jsx";
import FeaturesInput from "../../components/properties/FeaturesInput.jsx";
import PhotoManager from "../../components/properties/PhotoManager.jsx";

const toNumber = (v) => (v === "" || v == null ? null : Number(String(v).replace(/[,\s]/g, "")));
const wholeOrNull = (label, max) =>
  z.preprocess(toNumber, z.number({ error: `${label} must be a number` }).int(`${label} must be a whole number`).min(0, `${label} can't be negative`).max(max, `${label} is too large`).nullable());

const schema = z.object({
  unitNumber: z.string().trim().min(1, "Enter the unit number").max(30, "At most 30 characters"),
  unitType: z.string(),
  purpose: z.string(),
  floor: z.string(),
  block: z.string().trim().max(60),
  areaValue: z.preprocess(toNumber, z.number({ error: "Size must be a number" }).positive("Size must be more than 0").max(1_000_000).nullable()),
  areaUnit: z.string(),
  price: wholeOrNull("Price", 100_000_000_000),
  priceOnRequest: z.boolean(),
  isNegotiable: z.boolean(),
  installmentAvailable: z.boolean(),
  installmentNote: z.string().trim().max(300),
  bedrooms: wholeOrNull("Bedrooms", 50),
  bathrooms: wholeOrNull("Bathrooms", 50),
  availabilityStatus: z.string(),
  description: z.string().trim().max(5000),
  features: z.array(z.string()).max(30, "At most 30 features"),
  assignedAgent: z.string(),
});

const toFormValues = (u) => ({
  unitNumber: u?.unitNumber ?? "",
  unitType: u?.unitType ?? "shop",
  purpose: u?.purpose ?? "sale",
  floor: u?.floor === null || u?.floor === undefined ? (u ? "" : "0") : String(u.floor),
  block: u?.block ?? "",
  areaValue: u?.area?.value ?? "",
  areaUnit: u?.area?.unit ?? "sqft",
  price: u?.price ?? "",
  priceOnRequest: u?.priceOnRequest ?? false,
  isNegotiable: u?.isNegotiable ?? false,
  installmentAvailable: u?.installmentAvailable ?? false,
  installmentNote: u?.installmentNote ?? "",
  bedrooms: u?.bedrooms ?? "",
  bathrooms: u?.bathrooms ?? "",
  availabilityStatus: u?.availabilityStatus ?? "available",
  description: u?.description ?? "",
  features: u?.features ?? [],
  assignedAgent: u?.assignedAgent?._id ?? "",
});

const toPayload = (v) => {
  const plot = isPlotUnit(v.unitType);
  return {
    unitNumber: v.unitNumber,
    unitType: v.unitType,
    purpose: v.purpose,
    floor: plot || v.floor === "" ? null : Number(v.floor),
    block: v.block,
    area: v.areaValue ? { value: v.areaValue, unit: v.areaUnit } : null,
    price: v.priceOnRequest ? null : v.price,
    priceOnRequest: v.priceOnRequest,
    isNegotiable: v.isNegotiable,
    installmentAvailable: v.installmentAvailable,
    installmentNote: v.installmentAvailable ? v.installmentNote : "",
    bedrooms: plot ? null : v.bedrooms,
    bathrooms: plot ? null : v.bathrooms,
    availabilityStatus: v.availabilityStatus,
    description: v.description,
    features: v.features,
  };
};

const FORM_FIELDS = ["unitNumber", "unitType", "purpose", "floor", "block", "price", "bedrooms", "bathrooms", "installmentNote", "description"];

// /admin/projects/:projectId/units/new and /admin/units/:id/edit (Admin)
export default function UnitFormPage() {
  const { id, projectId: projectIdParam } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [unit, setUnit] = useState(null);
  const [project, setProject] = useState(null);
  const [agents, setAgents] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [images, setImages] = useState([]);
  const [pendingFiles, setPendingFiles] = useState([]);
  const [serverError, setServerError] = useState({ message: "", details: [] });
  const [intent, setIntent] = useState("save");

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: toFormValues(null) });

  useEffect(() => {
    const c = new AbortController();
    const load = isEdit
      ? getUnit(id, { signal: c.signal }).then((u) => {
          setUnit(u);
          setProject(u.projectId);
          setImages(u.images);
          reset(toFormValues(u));
        })
      : getProject(projectIdParam, { signal: c.signal }).then(setProject);
    load.catch((e) => e.name !== "CanceledError" && setLoadError(e.response?.status === 404 ? "notfound" : getErrorMessage(e)));
    listAgents({ status: "active", limit: 100 })
      .then(({ agents: list }) => setAgents(list))
      .catch(() => setAgents([]));
    return () => c.abort();
  }, [id, isEdit, projectIdParam, reset]);

  const [unitType, purpose, priceOnRequest, installmentAvailable, price] = watch(["unitType", "purpose", "priceOnRequest", "installmentAvailable", "price"]);
  const plot = isPlotUnit(unitType);
  const priceNumber = toNumber(price);
  const projectId = project?._id;

  const showServerError = (error) => {
    const details = error.response?.data?.details ?? [];
    let placed = false;
    for (const { field, message } of details) {
      const name = field === "area" || field?.startsWith("area.") ? "areaValue" : field;
      if (FORM_FIELDS.includes(name) || name === "areaValue") {
        setError(name, { type: "server", message });
        placed = true;
      }
    }
    setServerError({ message: placed ? "Please fix the highlighted fields." : getErrorMessage(error), details: placed ? [] : details.map((d) => d.message) });
  };

  const tryPublish = async (saved, notice) => {
    try {
      await updateUnitPublication(saved._id, "published");
      return `${unitName(saved)} (${saved.referenceCode}) is published on the website.`;
    } catch (error) {
      const reasons = error.response?.data?.details?.map((d) => d.message).join("; ");
      return `${notice} It could not be published yet: ${reasons || getErrorMessage(error)}.`;
    }
  };

  const onSubmit = async (values) => {
    setServerError({ message: "", details: [] });
    const payload = toPayload(values);
    try {
      if (!isEdit) {
        const saved = await createUnit(projectId, { ...payload, assignedAgent: values.assignedAgent || null });
        let notice = `${unitName(saved)} was saved as a draft with code ${saved.referenceCode}.`;
        if (pendingFiles.length) {
          try {
            await UNIT_PHOTO_API.upload(saved._id, pendingFiles);
          } catch (error) {
            navigate(`/admin/units/${saved._id}`, { replace: true, state: { notice: `${notice} Photos were not uploaded: ${getErrorMessage(error)}` } });
            return;
          }
        }
        if (intent === "publish") notice = await tryPublish(saved, notice);
        navigate(`/admin/units/${saved._id}`, { replace: true, state: { notice } });
        return;
      }
      const saved = await updateUnit(id, payload);
      if ((values.assignedAgent || null) !== (unit.assignedAgent?._id ?? null)) await assignUnit(id, values.assignedAgent || null);
      let notice = "Changes saved.";
      if (intent === "publish" && saved.publicationStatus !== "published") notice = await tryPublish(saved, notice);
      navigate(`/admin/units/${id}`, { state: { notice } });
    } catch (error) {
      showServerError(error);
    }
  };

  if (loadError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert>{loadError === "notfound" ? "This unit or project doesn't exist." : loadError}</Alert>
        <Link to="/admin/projects" className="font-semibold text-primary">
          Back to projects
        </Link>
      </div>
    );
  }
  if (!project) {
    return (
      <p className="flex items-center gap-2 text-muted" role="status">
        <Spinner size={18} /> Loading…
      </p>
    );
  }

  const err = (name) => errors[name]?.message;
  const back = isEdit ? `/admin/units/${id}` : `/admin/projects/${projectId}`;
  const isPublished = unit?.publicationStatus === "published";
  const projectArchived = project.publicationStatus === "archived";
  const projectLive = project.publicationStatus === "published";

  if (!isEdit && projectArchived) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert>{project.projectName} is archived. Restore it as a draft before adding units.</Alert>
        <Link to={back} className="font-semibold text-primary">
          Back to the project
        </Link>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title={isEdit ? `Edit ${unitName(unit)}` : "Add unit"}
        subtitle={
          <>
            In <Link to={`/admin/projects/${projectId}`} className="font-semibold text-primary">{project.projectName}</Link>
            {isEdit && ` · ${unit.referenceCode}`}. Location comes from the project.
          </>
        }
        actions={
          <Link to={back} className="inline-flex min-h-11 items-center font-semibold text-primary">
            Cancel
          </Link>
        }
      />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex max-w-4xl flex-col gap-5">
        {serverError.message && (
          <Alert>
            {serverError.message}
            {serverError.details.length > 0 && (
              <ul className="mt-1 list-disc pl-5">
                {serverError.details.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            )}
          </Alert>
        )}

        <FormSection title="Unit">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Unit number" placeholder="G-01, 4B, Plot 12" hint="Unique inside this project." error={err("unitNumber")} {...register("unitNumber")} />
            <SelectField label="Unit type" options={UNIT_TYPE_OPTIONS} error={err("unitType")} {...register("unitType")} />
            <SelectField label="Purpose" options={PURPOSE_OPTIONS} {...register("purpose")} />
            <SelectField label="Availability" options={AVAILABILITY_OPTIONS} {...register("availabilityStatus")} />
            {!plot && <SelectField label="Floor" options={FLOOR_OPTIONS} error={err("floor")} {...register("floor")} />}
            <TextField label="Block / tower (optional)" placeholder="Tower A" error={err("block")} {...register("block")} />
          </div>
        </FormSection>

        <FormSection title="Size and rooms">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Size" inputMode="decimal" placeholder="350" hint="Needed before publishing." error={err("areaValue")} {...register("areaValue")} />
            <SelectField label="Size unit" options={AREA_UNIT_OPTIONS} {...register("areaUnit")} />
            {!plot && (
              <>
                <TextField label="Bedrooms (optional)" inputMode="numeric" error={err("bedrooms")} {...register("bedrooms")} />
                <TextField label="Bathrooms (optional)" inputMode="numeric" error={err("bathrooms")} {...register("bathrooms")} />
              </>
            )}
          </div>
        </FormSection>

        <FormSection title="Price and payment">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label={purpose === "rent" ? "Rent per month (PKR)" : "Price (PKR)"}
              inputMode="numeric"
              disabled={priceOnRequest}
              error={err("price")}
              hint={priceOnRequest ? "Not shown: “Price on request” is ticked." : priceNumber > 0 ? `= PKR ${formatPkrDigits(priceNumber)}` : "A price or “Price on request” is needed before publishing."}
              {...register("price")}
            />
            <div className="flex flex-col">
              <CheckboxField label="Price on request" {...register("priceOnRequest")} />
              <CheckboxField label="Negotiable" {...register("isNegotiable")} />
              <CheckboxField label="Installments available" {...register("installmentAvailable")} />
            </div>
            {installmentAvailable && (
              <TextField className="sm:col-span-2" label="Installment note (optional)" placeholder="2-year plan, 30% down payment" error={err("installmentNote")} {...register("installmentNote")} />
            )}
          </div>
        </FormSection>

        <FormSection title="Description and features">
          <TextAreaField label="Description (optional)" rows={4} error={err("description")} {...register("description")} />
          <div className="mt-4">
            <Controller
              control={control}
              name="features"
              render={({ field }) => <FeaturesInput value={field.value} onChange={field.onChange} suggestions={COMMON_UNIT_FEATURES} />}
            />
            {err("features") && <p className="mt-2 text-[13px] text-error">{err("features")}</p>}
          </div>
        </FormSection>

        <FormSection title="Photos" description="Optional. Without photos the website shows the project's cover photo.">
          <PhotoManager
            propertyId={isEdit ? id : null}
            images={images}
            onImagesChange={setImages}
            isPublished={isPublished}
            pendingFiles={pendingFiles}
            onPendingChange={setPendingFiles}
            api={UNIT_PHOTO_API}
            max={MAX_UNIT_IMAGES}
            noun="unit"
          />
        </FormSection>

        <FormSection title="Agent">
          <SelectField
            label="Assigned agent"
            options={[{ value: "", label: "Unassigned" }, ...agents.map((a) => ({ value: a._id, label: a.name }))]}
            hint="The agent sees this unit and can change its availability and description."
            {...register("assignedAgent")}
          />
        </FormSection>

        <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-end gap-2.5 border-t border-line bg-dash/95 px-4 py-3 sm:mx-0 sm:rounded-[10px] sm:border sm:bg-white sm:px-5">
          {!projectLive && !isPublished && <p className="mr-auto text-[13px] text-muted">Publish the project first to put units on the website.</p>}
          <Link to={back} className="inline-flex min-h-11 items-center px-3 font-semibold text-primary">
            Cancel
          </Link>
          <Button type="submit" variant={isPublished || !projectLive ? "primary" : "secondary"} loading={isSubmitting && intent === "save"} disabled={isSubmitting} onClick={() => setIntent("save")}>
            {isEdit ? "Save changes" : "Save draft"}
          </Button>
          {!isPublished && projectLive && (
            <Button type="submit" loading={isSubmitting && intent === "publish"} disabled={isSubmitting} onClick={() => setIntent("publish")}>
              Save and publish
            </Button>
          )}
        </div>
      </form>
    </>
  );
}
