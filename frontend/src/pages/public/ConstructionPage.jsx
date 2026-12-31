import { useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import useBrand from "../../hooks/useBrand.js";
import useFetch from "../../hooks/useFetch.js";
import usePageMeta from "../../hooks/usePageMeta.js";
import SelectField from "../../components/ui/SelectField.jsx";
import TextField from "../../components/ui/TextField.jsx";
import TextAreaField from "../../components/ui/TextAreaField.jsx";
import Button from "../../components/ui/Button.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Modal from "../../components/ui/Modal.jsx";
import { Wrap, btn, CardGridSkeleton, ErrorState, EmptyState, Pagination, WhatsAppIcon, PhoneIcon } from "../../components/public/PublicUI.jsx";
import { PortfolioCard } from "../../components/public/Cards.jsx";
import { customerSchema, customerDefaults, CustomerFields, ConsentAndHoneypot, PhotoPicker, SentMessage, optionalNumber, toNumber } from "../../components/public/FormBits.jsx";
import { listPortfolio, getPortfolioItem, sendConstructionInquiry } from "../../services/publicService.js";
import { getErrorMessage } from "../../services/api.js";
import { CONSTRUCTION_SERVICE_LABELS } from "../../utils/lead.js";
import { AREA_UNIT_OPTIONS, thumbnailUrl, formatLocation } from "../../utils/property.js";
import { formatSize } from "../../utils/project.js";
import { whatsappLink, telLink, displayPhone } from "../../utils/contact.js";

// Module 1 + Module 10 — /construction: services, the portfolio ("Built by …") and the consultation form.
// The form saves a Lead with inquiryType "construction_service" and nested constructionDetails.

const SERVICE_TEXT = {
  complete_house: "From foundation to keys: structure, finishing and fittings, one team.",
  grey_structure: "Foundation, columns, slabs, walls and roof, built to approved drawings.",
  finishing: "Tiles, paint, woodwork, electrical and plumbing fittings.",
  architectural_design: "Plans, elevations and approval drawings for your plot size.",
  interior_design: "Layouts, kitchens, wardrobes, lighting and materials.",
  renovation: "Upgrades, extensions, new floors and repairs for existing homes.",
  commercial_building: "Shops, offices and plazas built for your business.",
  other: "Boundary walls, basements, solar, and anything else you need built.",
};

const todayPk = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());

const schema = z.object({
  ...customerSchema,
  requestedService: z.string().min(1, "Choose a service"),
  city: z.string().trim().min(1, "City is required").max(60),
  society: z.string().trim().max(60),
  address: z.string().trim().max(200),
  sizeValue: optionalNumber("Plot size"),
  sizeUnit: z.string(),
  estimatedBudget: optionalNumber("Budget", { int: true }),
  desiredStartDate: z.string().refine((v) => v === "" || v >= todayPk(), "Choose today or a later date"),
  description: z.string().trim().max(3000),
});

export default function ConstructionPage() {
  const brand = useBrand();
  const builder = brand.constructionBrandName || brand.agencyName;
  usePageMeta("Construction services", `${builder}: house construction, grey structure, finishing, design and renovation. See our completed work and request a free consultation.`);
  const { hash } = useLocation();
  // Links like /construction#portfolio scroll to that section once the page has drawn
  useEffect(() => {
    if (hash) setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth" }), 150);
  }, [hash]);
  const wa = whatsappLink(brand.whatsappNumber, `Hi ${builder}, I want to discuss a construction project.`);
  const tel = telLink(brand.phone);

  return (
    <>
      <section className="bg-primary-dark text-[#D5E1DB]">
        <Wrap className="py-14 sm:py-20">
          <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-brass">Construction services · Built by {builder}</p>
          <h1 className="mt-3 max-w-3xl text-[34px] font-bold leading-[1.1] text-white sm:text-[48px]">From an empty plot to a finished home.</h1>
          <p className="mt-5 max-w-2xl text-[17px] leading-relaxed">Design, grey structure, finishing and renovation by one accountable team. Tell us about your plot and get a free consultation.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href="#consultation" className={btn.brass}>
              Request a consultation
            </a>
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" className={btn.whatsapp} data-testid="whatsapp-link">
                <WhatsAppIcon /> WhatsApp
              </a>
            )}
            {tel && (
              <a href={tel} className={btn.ghostDark} data-testid="call-link">
                <PhoneIcon /> Call {displayPhone(brand.phone)}
              </a>
            )}
          </div>
        </Wrap>
      </section>

      <Wrap as="section" className="py-14" aria-labelledby="services-title">
        <h2 id="services-title" className="text-[26px] font-bold sm:text-[32px]">
          What we build
        </h2>
        <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(CONSTRUCTION_SERVICE_LABELS).map(([key, label]) => (
            <li key={key} className="rounded-[10px] border border-line bg-white p-5">
              <h3 className="font-semibold">{label}</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{SERVICE_TEXT[key]}</p>
            </li>
          ))}
        </ul>
      </Wrap>

      <Portfolio />
      <ConsultationForm />
    </>
  );
}

function Portfolio() {
  const [params, setParams] = useSearchParams();
  const service = CONSTRUCTION_SERVICE_LABELS[params.get("service")] ? params.get("service") : "";
  const page = /^[1-9]\d{0,3}$/.test(params.get("page") ?? "") ? params.get("page") : undefined;
  const { data, loading, error, reload } = useFetch((signal) => listPortfolio({ serviceType: service, page, limit: 9 }, signal), [service, page]);
  const [open, setOpen] = useState(null);
  const setService = (s) => {
    const next = new URLSearchParams(params);
    s ? next.set("service", s) : next.delete("service");
    next.delete("page");
    setParams(next, { preventScrollReset: true });
  };
  if (!loading && !error && !data.items.length && !service) return null; // nothing published yet

  return (
    <section id="portfolio" className="scroll-mt-20 border-y border-line bg-white py-14" aria-labelledby="portfolio-title">
      <Wrap>
        <h2 id="portfolio-title" className="text-[26px] font-bold sm:text-[32px]">
          Our completed work
        </h2>
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filter by service">
          {[["", "All work"], ...Object.entries(CONSTRUCTION_SERVICE_LABELS)].map(([key, label]) => (
            <button
              key={key || "all"}
              type="button"
              aria-pressed={service === key}
              onClick={() => setService(key)}
              className={`min-h-11 cursor-pointer rounded-full border px-4 text-[14px] font-semibold ${service === key ? "border-primary bg-primary text-white" : "border-line bg-white text-ink-soft hover:border-primary"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="mt-6">
          {loading ? (
            <CardGridSkeleton count={3} />
          ) : error ? (
            <ErrorState message={error} onRetry={reload} />
          ) : !data.items.length ? (
            <EmptyState title="No completed work in this category yet" />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {data.items.map((item) => (
                  <PortfolioCard key={item.slug} item={item} onOpen={() => setOpen(item.slug)} />
                ))}
              </div>
              <Pagination pagination={data.pagination} label="projects" />
            </>
          )}
        </div>
      </Wrap>
      <Modal open={!!open} title="Completed work" onClose={() => setOpen(null)} width="max-w-4xl">
        {open && <PortfolioDetail slug={open} />}
      </Modal>
    </section>
  );
}

function PortfolioDetail({ slug }) {
  const { data: item, loading, error } = useFetch((signal) => getPortfolioItem(slug, signal), [slug]);
  if (loading) return <p className="text-muted">Loading…</p>;
  if (error) return <Alert>{error}</Alert>;
  const order = { before: 0, after: 1, other: 2 };
  const images = [...(item.images ?? [])].sort((a, b) => (order[a.label] ?? 2) - (order[b.label] ?? 2));
  return (
    <div className="flex max-h-[70vh] flex-col gap-4 overflow-y-auto">
      <div>
        <h3 className="text-[20px] font-bold">{item.title}</h3>
        <p className="text-muted">{[CONSTRUCTION_SERVICE_LABELS[item.serviceType], formatLocation(item.location, { withCity: true }), item.completionYear, item.plotSize ? formatSize(item.plotSize) : null].filter(Boolean).join(" · ")}</p>
        <p className="mt-1 font-semibold">Built by {item.builtBy}</p>
        {item.description && <p className="mt-3 whitespace-pre-line text-ink-soft">{item.description}</p>}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {images.map((img, i) => (
          <figure key={img.url}>
            <img src={thumbnailUrl(img.url, 800)} alt={`${item.title} — ${img.label === "other" ? `photo ${i + 1}` : img.label}`} loading="lazy" className="block aspect-[4/3] w-full rounded-md bg-photo object-cover" />
            {img.label !== "other" && <figcaption className="mt-1 text-[13px] font-semibold capitalize text-muted">{img.label}</figcaption>}
          </figure>
        ))}
      </div>
    </div>
  );
}

function ConsultationForm() {
  const brand = useBrand();
  const [files, setFiles] = useState([]);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { ...customerDefaults, requestedService: "", city: brand.city || "", society: "", address: "", sizeValue: "", sizeUnit: "marla", estimatedBudget: "", desiredStartDate: "", description: "" },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (v) => {
    setError("");
    const size = toNumber(v.sizeValue);
    const budget = toNumber(v.estimatedBudget);
    const body = {
      customerName: v.customerName,
      phone: v.phone,
      ...(v.email && { email: v.email }),
      consentGiven: true,
      ...(v.website && { website: v.website }),
      constructionDetails: {
        requestedService: v.requestedService,
        siteLocation: { city: v.city, ...(v.society && { society: v.society }), ...(v.address && { address: v.address }) },
        ...(size > 0 && { plotSize: { value: size, unit: v.sizeUnit } }),
        ...(budget != null && { estimatedBudget: budget }),
        ...(v.desiredStartDate && { desiredStartDate: v.desiredStartDate }),
        ...(v.description && { description: v.description }),
      },
    };
    try {
      await sendConstructionInquiry(body, files);
      setSent(true);
    } catch (e) {
      setError(getErrorMessage(e));
    }
  });

  return (
    <Wrap as="section" id="consultation" className="scroll-mt-20 py-14" aria-labelledby="consultation-title">
      <div className="mx-auto max-w-3xl rounded-[10px] border border-line bg-white p-5 sm:p-8">
        <h2 id="consultation-title" className="text-[26px] font-bold sm:text-[30px]">
          Want to build yours?
        </h2>
        <p className="mb-6 mt-1 text-muted">Tell us about your plot. We reply within one working day with a free consultation.</p>
        {sent ? (
          <SentMessage title="Thank you! Your request has been sent." text="Our construction team will call you to discuss your plot and budget." testId="construction-sent" />
        ) : (
          <form onSubmit={submit} noValidate className="flex flex-col gap-4" data-testid="construction-form">
            <CustomerFields register={register} errors={errors} />
            <SelectField
              label="Service needed"
              options={[{ value: "", label: "Choose a service" }, ...Object.entries(CONSTRUCTION_SERVICE_LABELS).map(([value, label]) => ({ value, label }))]}
              error={errors.requestedService?.message}
              {...register("requestedService")}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <TextField label="Site city" error={errors.city?.message} {...register("city")} />
              <TextField label="Society / area (optional)" error={errors.society?.message} {...register("society")} />
              <TextField label="Plot / address (optional)" error={errors.address?.message} {...register("address")} />
            </div>
            <div className="grid grid-cols-[1fr_auto] gap-3 sm:grid-cols-[1fr_140px_1.3fr_1.2fr]">
              <TextField label="Plot size" inputMode="decimal" placeholder="e.g. 10" error={errors.sizeValue?.message} {...register("sizeValue")} />
              <SelectField label="Unit" options={AREA_UNIT_OPTIONS} {...register("sizeUnit")} />
              <TextField label="Budget (PKR, optional)" inputMode="numeric" placeholder="e.g. 9000000" className="col-span-2 sm:col-span-1" error={errors.estimatedBudget?.message} {...register("estimatedBudget")} />
              <TextField label="Start date (optional)" type="date" min={todayPk()} className="col-span-2 sm:col-span-1" error={errors.desiredStartDate?.message} {...register("desiredStartDate")} />
            </div>
            <TextAreaField label="Tell us more (optional)" rows={4} placeholder="Number of floors, rooms, style, anything we should know…" error={errors.description?.message} {...register("description")} />
            <PhotoPicker files={files} onChange={setFiles} max={5} />
            <ConsentAndHoneypot register={register} errors={errors} />
            <Alert>{error}</Alert>
            <Button type="submit" loading={isSubmitting} className="min-h-12 text-[15px]">
              Request a consultation
            </Button>
          </form>
        )}
      </div>
    </Wrap>
  );
}
