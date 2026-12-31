import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import useAuth from "../../hooks/useAuth.js";
import useLocations from "../../hooks/useLocations.js";
import {
  getProperty,
  createProperty,
  updateProperty,
  updatePublication,
  assignAgent,
  uploadImages,
} from "../../services/propertyService.js";
import { listUsers } from "../../services/userService.js";
import { getLead, updateLead } from "../../services/leadService.js";
import { getErrorMessage } from "../../services/api.js";
import { societiesOf, phasesOf, blocksOf } from "../../services/locationService.js";
import { phoneField } from "../../utils/validation.js";
import { formatPhone } from "../../utils/phone.js";
import {
  PROPERTY_TYPE_LABELS,
  PROPERTY_TYPE_OPTIONS,
  PURPOSE_LABELS,
  PURPOSE_OPTIONS,
  AVAILABILITY_LABELS,
  AVAILABILITY_OPTIONS,
  AREA_UNIT_LABELS,
  AREA_UNIT_OPTIONS,
  PUBLICATION_LABELS,
  AGENT_EDITABLE_FIELDS,
  PLOT_TYPE_OPTIONS,
  POSSESSION_OPTIONS,
  DEVELOPMENT_OPTIONS,
  COMMON_FEATURES,
  COMMON_PLOT_FEATURES,
  isPlotType,
  plotAddress,
  formatPrice,
  formatArea,
  formatLocation,
} from "../../utils/property.js";
import useListingSection from "../../hooks/useListingSection.js";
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

// ---------- Form rules (the backend checks the same rules again) ----------

// Inputs give text; "" means "not set". "1,50,00,000" is accepted too.
const numberOrNull = ({ label, max, integer = true }) =>
  z.preprocess(
    (value) => (value === "" || value == null ? null : Number(String(value).replace(/[,\s]/g, ""))),
    z
      .number({ error: `${label} must be a number` })
      .min(0, `${label} can't be negative`)
      .max(max, `${label} is too large`)
      .refine((n) => !integer || Number.isInteger(n), `${label} must be a whole number`)
      .nullable()
  );

const MAP_HOSTS = ["google.com", "www.google.com", "maps.google.com", "goo.gl", "maps.app.goo.gl"];
const isMapUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && MAP_HOSTS.includes(url.hostname);
  } catch {
    return false;
  }
};

const schema = z.object({
  title: z.string().trim().min(5, "Title must be at least 5 characters").max(150, "Title must be at most 150 characters"),
  description: z.string().trim().max(5000, "Description must be at most 5000 characters"),
  propertyType: z.enum(Object.keys(PROPERTY_TYPE_LABELS), { error: "Choose a property type" }),
  purpose: z.enum(Object.keys(PURPOSE_LABELS), { error: "Choose sale or rent" }),
  location: z.object({
    city: z.string().min(1, "Choose a city"),
    society: z.string().min(1, "Choose a society"),
    phase: z.string(),
    block: z.string(),
    address: z.string().trim().max(200, "Address must be at most 200 characters"),
    mapUrl: z
      .string()
      .trim()
      .max(500)
      .refine((value) => !value || isMapUrl(value), "Paste a Google Maps link (https://maps.app.goo.gl/…)"),
  }),
  price: numberOrNull({ label: "Price", max: 100_000_000_000 }),
  priceOnRequest: z.boolean(),
  isNegotiable: z.boolean(),
  areaValue: numberOrNull({ label: "Size", max: 1_000_000, integer: false }).refine(
    (value) => value === null || value > 0,
    "Size must be more than 0"
  ),
  areaUnit: z.enum(Object.keys(AREA_UNIT_LABELS)),
  bedrooms: numberOrNull({ label: "Bedrooms", max: 50 }),
  bathrooms: numberOrNull({ label: "Bathrooms", max: 50 }),
  floors: numberOrNull({ label: "Floors", max: 100 }),
  furnished: z.boolean(),
  features: z.array(z.string()).max(30, "At most 30 features"),
  owner: z.object({
    name: z.string().trim().max(100),
    phone: phoneField,
    demandPrice: numberOrNull({ label: "Demand price", max: 100_000_000_000 }),
    notes: z.string().trim().max(2000, "Notes must be at most 2000 characters"),
  }),
  availabilityStatus: z.enum(Object.keys(AVAILABILITY_LABELS)),
  assignedAgent: z.string(),
  // Module 4: only sent when the type is a plot
  plot: z.object({
    plotNumber: z.string().trim().max(30, "At most 30 characters"),
    streetNumber: z.string().trim().max(30, "At most 30 characters"),
    isCorner: z.boolean(),
    isParkFacing: z.boolean(),
    isMainRoadFacing: z.boolean(),
    possession: z.enum(["available", "not_available"]),
    developmentStatus: z.enum(["developed", "under_development"]),
  }),
});

// Property from the API → form values (text inputs need "" instead of null)
const toFormValues = (p, defaultType = "house") => ({
  plot: {
    plotNumber: p?.plotDetails?.plotNumber ?? "",
    streetNumber: p?.plotDetails?.streetNumber ?? "",
    isCorner: p?.plotDetails?.isCorner ?? false,
    isParkFacing: p?.plotDetails?.isParkFacing ?? false,
    isMainRoadFacing: p?.plotDetails?.isMainRoadFacing ?? false,
    possession: p?.plotDetails?.possession ?? "not_available",
    developmentStatus: p?.plotDetails?.developmentStatus ?? "under_development",
  },
  title: p?.title ?? "",
  description: p?.description ?? "",
  propertyType: p?.propertyType ?? defaultType,
  purpose: p?.purpose ?? "sale",
  location: {
    city: p?.location?.city ?? "",
    society: p?.location?.society ?? "",
    phase: p?.location?.phase ?? "",
    block: p?.location?.block ?? "",
    address: p?.location?.address ?? "",
    mapUrl: p?.location?.mapUrl ?? "",
  },
  price: p?.price ?? "",
  priceOnRequest: p?.priceOnRequest ?? false,
  isNegotiable: p?.isNegotiable ?? false,
  areaValue: p?.area?.value ?? "",
  areaUnit: p?.area?.unit ?? "marla",
  bedrooms: p?.bedrooms ?? "",
  bathrooms: p?.bathrooms ?? "",
  floors: p?.floors ?? "",
  furnished: p?.furnished ?? false,
  features: p?.features ?? [],
  owner: {
    name: p?.ownerDetails?.name ?? "",
    phone: formatPhone(p?.ownerDetails?.phone) || "",
    demandPrice: p?.ownerDetails?.demandPrice ?? "",
    notes: p?.ownerDetails?.notes ?? "",
  },
  availabilityStatus: p?.availabilityStatus ?? "available",
  assignedAgent: p?.assignedAgent?._id ?? "",
});

// Checked form values → the JSON the API expects
const toPayload = (v) => {
  const owner = v.owner;
  const hasOwner = owner.name || owner.phone || owner.demandPrice !== null || owner.notes;
  const isPlot = isPlotType(v.propertyType);
  const plotPart = isPlot
    ? {
        // plots have no rooms; the server refuses them
        bedrooms: null,
        bathrooms: null,
        floors: null,
        furnished: false,
        plotDetails: {
          ...v.plot,
          plotNumber: v.plot.plotNumber || undefined,
          streetNumber: v.plot.streetNumber || undefined,
        },
      }
    : {};
  return {
    title: v.title,
    description: v.description,
    propertyType: v.propertyType,
    purpose: v.purpose,
    location: {
      city: v.location.city,
      society: v.location.society,
      phase: v.location.phase || undefined,
      block: v.location.block || undefined,
      address: v.location.address || undefined,
      mapUrl: v.location.mapUrl || undefined,
    },
    price: v.priceOnRequest ? null : v.price,
    priceOnRequest: v.priceOnRequest,
    isNegotiable: v.isNegotiable,
    area: v.areaValue ? { value: v.areaValue, unit: v.areaUnit } : null,
    bedrooms: v.bedrooms,
    bathrooms: v.bathrooms,
    floors: v.floors,
    furnished: v.furnished,
    features: v.features,
    ownerDetails: hasOwner
      ? { name: owner.name || undefined, phone: owner.phone || null, demandPrice: owner.demandPrice, notes: owner.notes || undefined }
      : null,
    availabilityStatus: v.availabilityStatus,
    ...plotPart,
  };
};

// Server field names → form field names, so errors appear under the right input
const SERVER_FIELD_MAP = {
  "area.value": "areaValue",
  "area.unit": "areaUnit",
  "ownerDetails.name": "owner.name",
  "ownerDetails.phone": "owner.phone",
  "ownerDetails.demandPrice": "owner.demandPrice",
  "ownerDetails.notes": "owner.notes",
  "plotDetails.plotNumber": "plot.plotNumber",
  "plotDetails.streetNumber": "plot.streetNumber",
  "plotDetails.possession": "plot.possession",
  "plotDetails.developmentStatus": "plot.developmentStatus",
};
const FORM_FIELDS = [
  "title", "description", "propertyType", "purpose", "location.city", "location.society", "location.phase",
  "location.block", "location.address", "location.mapUrl", "price", "areaValue", "areaUnit", "bedrooms",
  "bathrooms", "floors", "owner.name", "owner.phone", "owner.demandPrice", "owner.notes", "availabilityStatus",
  "assignedAgent", "plot.plotNumber", "plot.streetNumber", "plot.possession", "plot.developmentStatus",
];

const pick = (object, keys) => Object.fromEntries(keys.filter((k) => k in object).map((k) => [k, object[k]]));

// ---------- Page ----------

// /admin/properties/new, /admin/properties/:id/edit, /agent/properties/:id/edit
// /admin/plots/new,      /admin/plots/:id/edit,      /agent/plots/:id/edit   (Module 4: same form)
export default function PropertyFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const flash = useLocation().state?.notice ?? "";
  const { user } = useAuth();
  const isAdmin = user.role === "admin";
  const { basePath, isPlotSection } = useListingSection();
  const { locations, loading: locationsLoading, error: locationsError } = useLocations();

  const [property, setProperty] = useState(null);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState("");
  const [agents, setAgents] = useState([]);
  const [images, setImages] = useState([]);
  const [pendingFiles, setPendingFiles] = useState([]);
  const [serverError, setServerError] = useState({ message: "", details: [] });
  const [intent, setIntent] = useState("save");
  // Module 6: "Create listing from this request" opens /admin/properties/new?fromLead=<leadId>
  const [searchParams] = useSearchParams();
  const fromLeadId = !isEdit && isAdmin ? searchParams.get("fromLead") : null;
  const [fromLead, setFromLead] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: toFormValues(null, isPlotSection ? "residential_plot" : "house"),
  });

  // Load the property when editing
  useEffect(() => {
    if (!isEdit) return;
    const controller = new AbortController();
    getProperty(id, { signal: controller.signal })
      .then((p) => {
        setProperty(p);
        setImages(p.images);
        reset(toFormValues(p));
      })
      .catch((error) => {
        if (error.name !== "CanceledError") {
          setLoadError(error.response?.status === 404 ? "notfound" : getErrorMessage(error));
        }
      })
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [id, isEdit, reset]);

  // Fill the new listing from the owner's listing request (Module 6). Places are used only if they
  // exist in the agency's location list; staff choose the rest. The owner's photos are NOT copied:
  // staff take their own photos at the visit.
  useEffect(() => {
    if (!fromLeadId || locationsLoading) return;
    const controller = new AbortController();
    getLead(fromLeadId, { signal: controller.signal })
      .then((lead) => {
        const d = lead.listingRequestDetails;
        if (!d) return;
        setFromLead(lead);
        const cityEntry = locations.find((c) => c.city.toLowerCase() === d.location?.city?.toLowerCase());
        const society = cityEntry?.societies?.find((s) => s.name.toLowerCase() === d.location?.society?.toLowerCase());
        const size = d.size?.value ? `${d.size.value} ${AREA_UNIT_LABELS[d.size.unit]} ` : "";
        const place = d.location?.society || d.location?.city || "";
        reset({
          ...toFormValues(null, d.propertyType),
          title: `${size}${PROPERTY_TYPE_LABELS[d.propertyType]} for ${d.purpose === "rent" ? "rent" : "sale"}${place ? ` in ${place}` : ""}`.slice(0, 150),
          description: d.description ?? "",
          purpose: d.purpose ?? "sale",
          location: {
            city: cityEntry?.city ?? "",
            society: society?.name ?? "",
            phase: "",
            block: society && (society.blocks ?? []).includes(d.location?.block) ? d.location.block : "",
            address: "",
            mapUrl: "",
          },
          price: d.expectedPrice ?? "",
          areaValue: d.size?.value ?? "",
          areaUnit: d.size?.unit ?? "marla",
          owner: { name: lead.customerName, phone: formatPhone(lead.phoneNormalized), demandPrice: d.expectedPrice ?? "", notes: "" },
        });
      })
      .catch(() => setFromLead(null));
    return () => controller.abort();
  }, [fromLeadId, locationsLoading, locations, reset]);

  // New property + only one city in the list → choose it automatically
  useEffect(() => {
    if (!isEdit && locations.length === 1) setValue("location.city", locations[0].city);
  }, [isEdit, locations, setValue]);

  // Active agents for the assignment dropdown (Admin only)
  useEffect(() => {
    if (!isAdmin) return;
    listUsers({ role: "agent", status: "active", limit: 100 })
      .then(({ users }) => setAgents(users))
      .catch(() => setAgents([]));
  }, [isAdmin]);

  const [city, society, phase, priceOnRequest, priceValue, purpose] = watch([
    "location.city",
    "location.society",
    "location.phase",
    "priceOnRequest",
    "price",
    "purpose",
  ]);
  const societies = societiesOf(locations, city);
  const phases = phasesOf(locations, city, society);
  const blocks = blocksOf(locations, city, society, phase);

  // Choosing a new city/society/phase clears the choices below it
  const clearBelow = (...fields) => () => fields.forEach((f) => setValue(`location.${f}`, ""));

  const pricePreview = (() => {
    const n = Number(String(priceValue ?? "").replace(/[,\s]/g, ""));
    return n > 0 ? formatPrice({ price: n, purpose }) : "";
  })();

  const showServerError = (error) => {
    const details = error.response?.data?.details ?? [];
    let placed = false;
    for (const { field, message } of details) {
      const name = SERVER_FIELD_MAP[field] ?? field;
      if (FORM_FIELDS.includes(name)) {
        setError(name, { type: "server", message });
        placed = true;
      }
    }
    setServerError({
      message: placed ? "Please fix the highlighted fields." : getErrorMessage(error),
      details: placed ? [] : details.map((d) => d.message),
    });
  };

  const onSubmit = async (values) => {
    setServerError({ message: "", details: [] });
    const payload = toPayload(values);

    try {
      let saved;
      if (!isEdit) {
        // 1. Create the draft  2. Upload waiting photos  3. Publish if asked
        saved = await createProperty({ ...payload, assignedAgent: values.assignedAgent || null });
        let notice = `${saved.referenceCode} was saved as a draft.`;

        if (pendingFiles.length > 0) {
          try {
            for (let i = 0; i < pendingFiles.length; i += 10) await uploadImages(saved._id, pendingFiles.slice(i, i + 10));
          } catch (error) {
            navigate(`${basePath}/${saved._id}/edit`, {
              replace: true,
              state: { notice: `${notice} Some photos were not uploaded: ${getErrorMessage(error)} Please add them again.` },
            });
            return;
          }
        }
        if (intent === "publish") notice = await tryPublish(saved, notice);
        if (fromLead) {
          // link the request to the new listing, so the lead page shows "Listing created: EP-…"
          notice = await updateLead(fromLead._id, { createdListingId: saved._id })
            .then(() => `${notice} It is linked to ${fromLead.customerName}'s listing request.`)
            .catch(() => `${notice} (It could not be linked to the listing request.)`);
        }
        navigate(`${basePath}/${saved._id}`, { replace: true, state: { notice } });
        return;
      }

      // Editing: an Agent sends only the fields they are allowed to change
      saved = await updateProperty(id, isAdmin ? payload : pick(payload, AGENT_EDITABLE_FIELDS));
      let notice = "Changes saved.";
      if (isAdmin && (values.assignedAgent || null) !== (property.assignedAgent?._id ?? null)) {
        await assignAgent(id, values.assignedAgent || null);
      }
      if (intent === "publish" && saved.publicationStatus !== "published") notice = await tryPublish(saved, notice);
      navigate(`${basePath}/${id}`, { state: { notice } });
    } catch (error) {
      showServerError(error);
    }
  };

  // Publishing can fail (409) when something required is missing; the property stays a draft
  const tryPublish = async (saved, notice) => {
    try {
      await updatePublication(saved._id, { publicationStatus: "published" });
      return `${saved.referenceCode} is published and visible on the website.`;
    } catch (error) {
      const reasons = error.response?.data?.details?.map((d) => d.message).join("; ");
      return `${notice} It could not be published yet: ${reasons || getErrorMessage(error)}.`;
    }
  };

  // ---------- Loading / error states ----------
  // Wait for the location list too: a <select> can only show a saved value (e.g. "Taxila")
  // if that option already exists when the form is drawn.
  if (loading || locationsLoading) {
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

  const isPublished = property?.publicationStatus === "published";
  const err = (path) => path.split(".").reduce((node, key) => node?.[key], errors)?.message;
  // Plot or building is fixed: by the section for a new listing, by the saved type when editing
  const isPlot = isEdit ? isPlotType(property.propertyType) : isPlotSection;
  const noun = isPlot ? "plot" : "property";

  return (
    <>
      <PageHeader
        title={isEdit ? `Edit ${property.referenceCode}` : `Add ${noun}`}
        subtitle={
          isEdit
            ? `${property.title} · ${PUBLICATION_LABELS[property.publicationStatus]}`
            : `New ${noun === "plot" ? "plots" : "properties"} start as drafts. Nothing is public until it is published.`
        }
        actions={
          <Link to={isEdit ? `${basePath}/${id}` : basePath} className="inline-flex min-h-11 items-center font-semibold text-primary">
            Cancel
          </Link>
        }
      />

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex max-w-4xl flex-col gap-5">
        <Alert tone="info">{flash}</Alert>
        {fromLead && (
          <Alert tone="info">
            Filled in from {fromLead.customerName}&apos;s listing request. Check every field, add your own photos, then save. The
            owner&apos;s phone is in the private owner details.
          </Alert>
        )}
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
        {isAdmin && !locationsError && locations.length === 0 && (
          <Alert tone="info">
            The location list is empty. Add a city and society on the{" "}
            <Link to="/admin/settings/locations" className="font-semibold text-primary">
              Locations
            </Link>{" "}
            page first.
          </Alert>
        )}

        {isAdmin ? (
          <>
            <FormSection title="Basic details">
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  className="sm:col-span-2"
                  label="Title"
                  placeholder={isPlot ? "8 Marla corner plot, Plot 214" : "5 Marla double-storey house"}
                  error={err("title")}
                  {...register("title")}
                />
                <SelectField
                  label={isPlot ? "Plot type" : "Property type"}
                  options={isPlot ? PLOT_TYPE_OPTIONS : PROPERTY_TYPE_OPTIONS}
                  error={err("propertyType")}
                  {...register("propertyType")}
                />
                <SelectField label="Purpose" options={PURPOSE_OPTIONS} error={err("purpose")} {...register("purpose")} />
              </div>
            </FormSection>

            <FormSection title="Location" description="Choose from the agency's list so the website filters work.">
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
                  {...register("location.society", { onChange: clearBelow("phase", "block") })}
                />
                {phases.length > 0 && (
                  <SelectField
                    label="Phase (optional)"
                    options={[{ value: "", label: "No phase" }, ...phases.map((p) => ({ value: p.name, label: p.name }))]}
                    error={err("location.phase")}
                    {...register("location.phase", { onChange: clearBelow("block") })}
                  />
                )}
                {blocks.length > 0 && (
                  <SelectField
                    label="Block (optional)"
                    options={[{ value: "", label: "No block" }, ...blocks.map((b) => ({ value: b, label: b }))]}
                    error={err("location.block")}
                    {...register("location.block")}
                  />
                )}
                <TextField
                  className="sm:col-span-2"
                  label="Address (optional)"
                  placeholder="Street 4, House 12"
                  hint="Shown on the property's detail page."
                  error={err("location.address")}
                  {...register("location.address")}
                />
                <TextField
                  className="sm:col-span-2"
                  label="Google Maps link (optional)"
                  type="url"
                  placeholder="https://maps.app.goo.gl/…"
                  error={err("location.mapUrl")}
                  {...register("location.mapUrl")}
                />
              </div>
            </FormSection>

            <FormSection title="Price and size">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <TextField
                    label={purpose === "rent" ? "Rent per month (PKR)" : "Price (PKR)"}
                    inputMode="numeric"
                    placeholder="15000000"
                    disabled={priceOnRequest}
                    error={err("price")}
                    hint={priceOnRequest ? "Not shown: “Price on request” is ticked." : pricePreview && `= ${pricePreview}`}
                    {...register("price")}
                  />
                </div>
                <div className="flex flex-col">
                  <CheckboxField label="Price on request" hint="The website shows “Price on request” instead of a number." {...register("priceOnRequest")} />
                  <CheckboxField label="Negotiable" {...register("isNegotiable")} />
                </div>
                <TextField label="Size" inputMode="decimal" placeholder="5" error={err("areaValue")} {...register("areaValue")} />
                <SelectField label="Unit" options={AREA_UNIT_OPTIONS} error={err("areaUnit")} {...register("areaUnit")} hint="1 Marla = 225 sq ft" />
              </div>
            </FormSection>
          </>
        ) : (
          <FormSection title="Listing" description="Only the admin can change these details.">
            <dl className="grid gap-x-6 gap-y-3 text-[14px] sm:grid-cols-2">
              {[
                ["Title", property.title],
                ["Reference", property.referenceCode],
                ["Type", `${PROPERTY_TYPE_LABELS[property.propertyType]} · ${PURPOSE_LABELS[property.purpose]}`],
                ["Location", formatLocation(property.location, { withCity: true })],
                ...(isPlot ? [["Plot", plotAddress(property.plotDetails) || "—"]] : []),
                ["Price", formatPrice(property)],
                ["Size", formatArea(property.area) || "—"],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[12px] text-muted">{label}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </FormSection>
        )}

        {/* Module 4: plot fields appear only for plots */}
        {isPlot && (
          <FormSection title="Plot details">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Plot number" placeholder="214" error={err("plot.plotNumber")} {...register("plot.plotNumber")} />
              <TextField label="Street number" placeholder="7" error={err("plot.streetNumber")} {...register("plot.streetNumber")} />
              <SelectField label="Possession" options={POSSESSION_OPTIONS} error={err("plot.possession")} {...register("plot.possession")} />
              <SelectField
                label="Development"
                options={DEVELOPMENT_OPTIONS}
                error={err("plot.developmentStatus")}
                {...register("plot.developmentStatus")}
              />
              <div className="flex flex-wrap gap-x-6 sm:col-span-2" role="group" aria-label="Plot position">
                <CheckboxField label="Corner" {...register("plot.isCorner")} />
                <CheckboxField label="Park facing" {...register("plot.isParkFacing")} />
                <CheckboxField label="Main road facing" {...register("plot.isMainRoadFacing")} />
              </div>
            </div>
          </FormSection>
        )}

        <FormSection title="Details">
          <div className="grid gap-4 sm:grid-cols-3">
            {/* A plot has no rooms, so these are hidden (and the server refuses them for plots) */}
            {!isPlot && (
              <>
                <TextField label="Bedrooms" inputMode="numeric" error={err("bedrooms")} {...register("bedrooms")} />
                <TextField label="Bathrooms" inputMode="numeric" error={err("bathrooms")} {...register("bathrooms")} />
                <TextField label="Floors / storeys" inputMode="numeric" error={err("floors")} {...register("floors")} />
              </>
            )}
            <SelectField
              label="Availability"
              options={AVAILABILITY_OPTIONS}
              error={err("availabilityStatus")}
              {...register("availabilityStatus")}
            />
            {!isPlot && (
              <div className="flex items-end sm:col-span-2">
                <CheckboxField label="Furnished" {...register("furnished")} />
              </div>
            )}
            <TextAreaField
              className="sm:col-span-3"
              label="Description"
              placeholder={isPlot ? "Describe the plot: location, nearby places, documents…" : "Describe the property: rooms, condition, nearby places…"}
              error={err("description")}
              {...register("description")}
            />
          </div>
        </FormSection>

        <FormSection title="Features">
          <Controller
            control={control}
            name="features"
            render={({ field }) => (
              <FeaturesInput
                value={field.value}
                onChange={field.onChange}
                suggestions={isPlot ? COMMON_PLOT_FEATURES : COMMON_FEATURES}
              />
            )}
          />
          {err("features") && <p className="mt-2 text-[13px] text-error">{err("features")}</p>}
        </FormSection>

        <FormSection title="Photos">
          <PhotoManager
            propertyId={isEdit ? id : null}
            images={images}
            onImagesChange={setImages}
            isPublished={isPublished}
            pendingFiles={pendingFiles}
            onPendingChange={setPendingFiles}
          />
        </FormSection>

        <FormSection
          title="Owner / seller (private)"
          description="Never shown on the website. Only the admin and the assigned agent can see this."
          tone="private"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Owner name" autoComplete="off" error={err("owner.name")} {...register("owner.name")} />
            <TextField label="Owner phone" type="tel" placeholder="0300 1234567" error={err("owner.phone")} {...register("owner.phone")} />
            <TextField
              label="Owner's demand (PKR)"
              inputMode="numeric"
              error={err("owner.demandPrice")}
              {...register("owner.demandPrice")}
            />
            <TextAreaField className="sm:col-span-2" rows={3} label="Private notes" error={err("owner.notes")} {...register("owner.notes")} />
          </div>
        </FormSection>

        {isAdmin && (
          <FormSection title="Assignment">
            <SelectField
              label="Assigned agent"
              options={[{ value: "", label: "Unassigned" }, ...agents.map((a) => ({ value: a._id, label: a.name }))]}
              hint="The agent can see this property, its owner details and update its status."
              error={err("assignedAgent")}
              {...register("assignedAgent")}
            />
          </FormSection>
        )}

        {/* Actions */}
        <div className="sticky bottom-0 -mx-4 flex flex-wrap justify-end gap-2.5 border-t border-line bg-dash/95 px-4 py-3 sm:mx-0 sm:rounded-[10px] sm:border sm:bg-white sm:px-5">
          <Link to={isEdit ? `${basePath}/${id}` : basePath} className="inline-flex min-h-11 items-center px-3 font-semibold text-primary">
            Cancel
          </Link>
          <Button
            type="submit"
            variant={isAdmin && !isPublished ? "secondary" : "primary"}
            loading={isSubmitting && intent === "save"}
            disabled={isSubmitting}
            onClick={() => setIntent("save")}
          >
            {isEdit ? "Save changes" : "Save draft"}
          </Button>
          {isAdmin && !isPublished && (
            <Button type="submit" loading={isSubmitting && intent === "publish"} disabled={isSubmitting} onClick={() => setIntent("publish")}>
              Save and publish
            </Button>
          )}
        </div>
      </form>
    </>
  );
}
