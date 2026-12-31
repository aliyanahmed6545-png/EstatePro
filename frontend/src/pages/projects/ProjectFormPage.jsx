import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import useLocations from "../../hooks/useLocations.js";
import { getProject, createProject, updateProject, updateProjectPublication, PROJECT_PHOTO_API } from "../../services/projectService.js";
import { getErrorMessage } from "../../services/api.js";
import { societiesOf, phasesOf, blocksOf } from "../../services/locationService.js";
import { formatPkrDigits } from "../../utils/property.js";
import { PROJECT_TYPE_OPTIONS, PROJECT_STATUS_OPTIONS, COMMON_AMENITIES, MAX_PROJECT_IMAGES, toDateInput } from "../../utils/project.js";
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

// "" → null, "1,50,00,000" → 15000000
const numberOrNull = (label, max) =>
  z.preprocess(
    (v) => (v === "" || v == null ? null : Number(String(v).replace(/[,\s]/g, ""))),
    z.number({ error: `${label} must be a number` }).int(`${label} must be a whole number`).min(0, `${label} can't be negative`).max(max, `${label} is too large`).nullable()
  );

const schema = z.object({
  projectName: z.string().trim().min(3, "At least 3 characters").max(120),
  projectType: z.string().min(1, "Choose a project type"),
  status: z.string(),
  description: z.string().trim().max(8000),
  location: z.object({
    city: z.string().min(1, "Choose a city"),
    society: z.string().min(1, "Choose a society"),
    phase: z.string(),
    block: z.string(),
    address: z.string().trim().max(200),
    mapUrl: z.string().trim().max(500),
  }),
  developer: z.object({
    name: z.string().trim().max(100),
    phone: z.string().trim().max(20),
    website: z.string().trim().max(300).refine((v) => !v || /^https?:\/\/\S+\.\S+$/i.test(v), "Enter a full link starting with https://"),
    about: z.string().trim().max(2000),
  }),
  startingPrice: numberOrNull("Starting price", 100_000_000_000),
  priceOnRequest: z.boolean(),
  installmentAvailable: z.boolean(),
  installmentNote: z.string().trim().max(300),
  numberOfFloors: numberOrNull("Floors", 200),
  totalUnits: numberOrNull("Total units", 100000),
  expectedCompletionDate: z.string(),
  actualCompletionDate: z.string(),
  amenities: z.array(z.string()).max(40, "At most 40 amenities"),
});

const toFormValues = (p) => ({
  projectName: p?.projectName ?? "",
  projectType: p?.projectType ?? "commercial_plaza",
  status: p?.status ?? "upcoming",
  description: p?.description ?? "",
  location: {
    city: p?.location?.city ?? "",
    society: p?.location?.society ?? "",
    phase: p?.location?.phase ?? "",
    block: p?.location?.block ?? "",
    address: p?.location?.address ?? "",
    mapUrl: p?.location?.mapUrl ?? "",
  },
  developer: {
    name: p?.developerDetails?.name ?? "",
    phone: p?.developerDetails?.phone ?? "",
    website: p?.developerDetails?.website ?? "",
    about: p?.developerDetails?.about ?? "",
  },
  startingPrice: p?.startingPrice ?? "",
  priceOnRequest: p?.priceOnRequest ?? false,
  installmentAvailable: p?.installmentAvailable ?? false,
  installmentNote: p?.installmentNote ?? "",
  numberOfFloors: p?.numberOfFloors ?? "",
  totalUnits: p?.totalUnits ?? "",
  expectedCompletionDate: toDateInput(p?.expectedCompletionDate),
  actualCompletionDate: toDateInput(p?.actualCompletionDate),
  amenities: p?.amenities ?? [],
});

const toPayload = (v) => {
  const d = v.developer;
  const hasDeveloper = d.name || d.phone || d.website || d.about;
  return {
    projectName: v.projectName,
    projectType: v.projectType,
    status: v.status,
    description: v.description,
    location: {
      city: v.location.city,
      society: v.location.society,
      phase: v.location.phase || undefined,
      block: v.location.block || undefined,
      address: v.location.address || undefined,
      mapUrl: v.location.mapUrl || undefined,
    },
    developerDetails: hasDeveloper ? { name: d.name || undefined, phone: d.phone || undefined, website: d.website || undefined, about: d.about || undefined } : null,
    startingPrice: v.priceOnRequest ? null : v.startingPrice,
    priceOnRequest: v.priceOnRequest,
    installmentAvailable: v.installmentAvailable,
    installmentNote: v.installmentAvailable ? v.installmentNote || undefined : undefined,
    numberOfFloors: v.numberOfFloors,
    totalUnits: v.totalUnits,
    expectedCompletionDate: v.expectedCompletionDate || null,
    actualCompletionDate: v.actualCompletionDate || null,
    amenities: v.amenities,
  };
};

const SERVER_FIELD_MAP = { "developerDetails.website": "developer.website", "developerDetails.name": "developer.name" };

// /admin/projects/new and /admin/projects/:id/edit (Admin)
export default function ProjectFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { locations, loading: locationsLoading, error: locationsError } = useLocations();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(isEdit);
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
    setValue,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: toFormValues(null) });

  useEffect(() => {
    if (!isEdit) return;
    const controller = new AbortController();
    getProject(id, { signal: controller.signal })
      .then((p) => {
        setProject(p);
        setImages(p.projectImages);
        reset(toFormValues(p));
      })
      .catch((e) => e.name !== "CanceledError" && setLoadError(e.response?.status === 404 ? "notfound" : getErrorMessage(e)))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [id, isEdit, reset]);

  useEffect(() => {
    if (!isEdit && locations.length === 1) setValue("location.city", locations[0].city);
  }, [isEdit, locations, setValue]);

  const [city, society, phase, priceOnRequest, installmentAvailable, startingPrice] = watch([
    "location.city",
    "location.society",
    "location.phase",
    "priceOnRequest",
    "installmentAvailable",
    "startingPrice",
  ]);
  const clearBelow = (...fields) => () => fields.forEach((f) => setValue(`location.${f}`, ""));
  const pricePreview = (() => {
    const n = Number(String(startingPrice ?? "").replace(/[,\s]/g, ""));
    return n > 0 ? `= PKR ${formatPkrDigits(n)}` : "";
  })();

  const showServerError = (error) => {
    const details = error.response?.data?.details ?? [];
    let placed = false;
    for (const { field, message } of details) {
      const name = SERVER_FIELD_MAP[field] ?? field;
      if (["projectName", "projectType", "location.city", "location.society", "location.mapUrl", "developer.website", "developer.name"].includes(name)) {
        setError(name, { type: "server", message });
        placed = true;
      }
    }
    setServerError({ message: placed ? "Please fix the highlighted fields." : getErrorMessage(error), details: placed ? [] : details.map((d) => d.message) });
  };

  const tryPublish = async (saved, notice) => {
    try {
      await updateProjectPublication(saved._id, { publicationStatus: "published" });
      return `${saved.projectName} is published on the website.`;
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
        // 1. create the draft  2. upload waiting photos  3. publish if asked
        const saved = await createProject(payload);
        let notice = `${saved.projectName} was saved as a draft. Now add its units.`;
        if (pendingFiles.length) {
          try {
            for (let i = 0; i < pendingFiles.length; i += 10) await PROJECT_PHOTO_API.upload(saved._id, pendingFiles.slice(i, i + 10));
          } catch (error) {
            navigate(`/admin/projects/${saved._id}/edit`, { replace: true, state: { notice: `${notice} Some photos were not uploaded: ${getErrorMessage(error)}` } });
            return;
          }
        }
        if (intent === "publish") notice = await tryPublish(saved, notice);
        navigate(`/admin/projects/${saved._id}`, { replace: true, state: { notice } });
        return;
      }
      const saved = await updateProject(id, payload);
      let notice = "Changes saved.";
      if (intent === "publish" && saved.publicationStatus !== "published") notice = await tryPublish(saved, notice);
      navigate(`/admin/projects/${id}`, { state: { notice } });
    } catch (error) {
      showServerError(error);
    }
  };

  if (loading || locationsLoading) {
    return (
      <p className="flex items-center gap-2 text-muted" role="status">
        <Spinner size={18} /> Loading project…
      </p>
    );
  }
  if (loadError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert>{loadError === "notfound" ? "This project doesn't exist." : loadError}</Alert>
        <Link to="/admin/projects" className="font-semibold text-primary">
          Back to projects
        </Link>
      </div>
    );
  }

  const err = (path) => path.split(".").reduce((node, key) => node?.[key], errors)?.message;
  const societies = societiesOf(locations, city);
  const phases = phasesOf(locations, city, society);
  const blocks = blocksOf(locations, city, society, phase);
  const isPublished = project?.publicationStatus === "published";
  const back = isEdit ? `/admin/projects/${id}` : "/admin/projects";

  return (
    <>
      <PageHeader
        title={isEdit ? `Edit ${project.projectName}` : "Add project"}
        subtitle={isEdit ? "Units are managed on the project page." : "New projects start as drafts. Add the units after saving."}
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
        <Alert>{locationsError && `Location list could not be loaded: ${locationsError}`}</Alert>

        <FormSection title="Basic details">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField className="sm:col-span-2" label="Project name" placeholder="Niaz Heights" error={err("projectName")} {...register("projectName")} />
            <SelectField label="Project type" options={PROJECT_TYPE_OPTIONS} error={err("projectType")} {...register("projectType")} />
            <SelectField label="Construction status" options={PROJECT_STATUS_OPTIONS} {...register("status")} hint="A completed project can still have units for sale." />
            <TextAreaField
              className="sm:col-span-2"
              label="Description"
              placeholder="What the project is, where it is, what it offers…"
              hint="At least 20 characters before publishing."
              error={err("description")}
              {...register("description")}
            />
          </div>
        </FormSection>

        <FormSection title="Location" description="Every unit of the project uses this location.">
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label="City"
              options={[{ value: "", label: "Choose a city" }, ...locations.map((c) => ({ value: c.city, label: c.city }))]}
              error={err("location.city")}
              {...register("location.city", { onChange: clearBelow("society", "phase", "block") })}
            />
            <SelectField
              label="Society / area"
              options={[{ value: "", label: "Choose a society" }, ...societies.map((s) => ({ value: s.name, label: s.name }))]}
              error={err("location.society")}
              hint="Not in the list? Add it on the Locations page first."
              {...register("location.society", { onChange: clearBelow("phase", "block") })}
            />
            {phases.length > 0 && (
              <SelectField
                label="Phase (optional)"
                options={[{ value: "", label: "No phase" }, ...phases.map((p) => ({ value: p.name, label: p.name }))]}
                {...register("location.phase", { onChange: clearBelow("block") })}
              />
            )}
            {blocks.length > 0 && (
              <SelectField label="Block (optional)" options={[{ value: "", label: "No block" }, ...blocks.map((b) => ({ value: b, label: b }))]} {...register("location.block")} />
            )}
            <TextField className="sm:col-span-2" label="Address (optional)" placeholder="GT Road, near…" {...register("location.address")} />
            <TextField className="sm:col-span-2" label="Google Maps link (optional)" type="url" placeholder="https://maps.app.goo.gl/…" error={err("location.mapUrl")} {...register("location.mapUrl")} />
          </div>
        </FormSection>

        <FormSection title="Developer" description="Shown as “Developed by …”. The developer's phone stays private.">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Developer name" placeholder="Niaz Builders" error={err("developer.name")} {...register("developer.name")} />
            <TextField label="Developer phone (private)" type="tel" {...register("developer.phone")} />
            <TextField className="sm:col-span-2" label="Website (optional)" type="url" placeholder="https://…" error={err("developer.website")} {...register("developer.website")} />
            <TextAreaField className="sm:col-span-2" rows={3} label="About the developer (optional)" {...register("developer.about")} />
          </div>
        </FormSection>

        <FormSection title="Price and payment">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Starting price (PKR)"
              inputMode="numeric"
              placeholder="4500000"
              disabled={priceOnRequest}
              error={err("startingPrice")}
              hint={priceOnRequest ? "Not shown: “Price on request” is ticked." : pricePreview}
              {...register("startingPrice")}
            />
            <div className="flex flex-col">
              <CheckboxField label="Price on request" {...register("priceOnRequest")} />
              <CheckboxField label="Installments available" {...register("installmentAvailable")} />
            </div>
            {installmentAvailable && (
              <TextField className="sm:col-span-2" label="Installment note (optional)" placeholder="3-year plan, 25% down payment" error={err("installmentNote")} {...register("installmentNote")} />
            )}
          </div>
        </FormSection>

        <FormSection title="Building and dates">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Number of floors (optional)" inputMode="numeric" error={err("numberOfFloors")} {...register("numberOfFloors")} />
            <TextField label="Planned total units (optional)" inputMode="numeric" hint="As announced. Units you add are counted separately." error={err("totalUnits")} {...register("totalUnits")} />
            <TextField label="Expected completion (optional)" type="date" {...register("expectedCompletionDate")} />
            <TextField label="Actual completion (optional)" type="date" {...register("actualCompletionDate")} />
          </div>
        </FormSection>

        <FormSection title="Amenities">
          <Controller
            control={control}
            name="amenities"
            render={({ field }) => <FeaturesInput value={field.value} onChange={field.onChange} suggestions={COMMON_AMENITIES} />}
          />
          {err("amenities") && <p className="mt-2 text-[13px] text-error">{err("amenities")}</p>}
        </FormSection>

        <FormSection title="Photos">
          <PhotoManager
            propertyId={isEdit ? id : null}
            images={images}
            onImagesChange={setImages}
            isPublished={isPublished}
            pendingFiles={pendingFiles}
            onPendingChange={setPendingFiles}
            api={PROJECT_PHOTO_API}
            max={MAX_PROJECT_IMAGES}
            noun="project"
          />
        </FormSection>

        <div className="sticky bottom-0 -mx-4 flex flex-wrap justify-end gap-2.5 border-t border-line bg-dash/95 px-4 py-3 sm:mx-0 sm:rounded-[10px] sm:border sm:bg-white sm:px-5">
          <Link to={back} className="inline-flex min-h-11 items-center px-3 font-semibold text-primary">
            Cancel
          </Link>
          <Button type="submit" variant={isPublished ? "primary" : "secondary"} loading={isSubmitting && intent === "save"} disabled={isSubmitting} onClick={() => setIntent("save")}>
            {isEdit ? "Save changes" : "Save draft"}
          </Button>
          {!isPublished && (
            <Button type="submit" loading={isSubmitting && intent === "publish"} disabled={isSubmitting} onClick={() => setIntent("publish")}>
              Save and publish
            </Button>
          )}
        </div>
      </form>
    </>
  );
}
