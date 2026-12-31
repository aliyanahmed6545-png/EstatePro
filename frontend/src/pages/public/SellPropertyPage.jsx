import { useState } from "react";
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
import { Wrap, Breadcrumbs, btn, WhatsAppIcon, PhoneIcon } from "../../components/public/PublicUI.jsx";
import { customerSchema, customerDefaults, CustomerFields, ConsentAndHoneypot, PhotoPicker, SuggestField, SentMessage, optionalNumber, toNumber } from "../../components/public/FormBits.jsx";
import { sendListingRequest, getLocations } from "../../services/publicService.js";
import { getErrorMessage } from "../../services/api.js";
import { PROPERTY_TYPE_LABELS, AREA_UNIT_OPTIONS } from "../../utils/property.js";
import { whatsappLink, telLink, displayPhone } from "../../utils/contact.js";

// Module 1 — "Sell or rent your property" (/sell).
// The public never publishes a listing directly. This form saves a Lead with
// inquiryType "property_listing_request"; staff call the owner, visit, then create the real listing.

const TYPE_OPTIONS = [{ value: "", label: "Choose a type" }, ...Object.entries(PROPERTY_TYPE_LABELS).map(([value, label]) => ({ value, label }))];

const schema = z.object({
  ...customerSchema,
  purpose: z.enum(["sale", "rent"], { error: "Choose sell or rent" }),
  propertyType: z.string().min(1, "Choose a property type"),
  city: z.string().trim().min(1, "City is required").max(60),
  society: z.string().trim().max(60),
  block: z.string().trim().max(60),
  sizeValue: optionalNumber("Size"),
  sizeUnit: z.string(),
  expectedPrice: optionalNumber("Price", { int: true }),
  description: z.string().trim().max(3000),
});

export default function SellPropertyPage() {
  const brand = useBrand();
  usePageMeta("Sell or rent your property", `List your house, plot or shop with ${brand.agencyName}. Send the details and an agent will call you, visit and list it.`);
  const { data: locations } = useFetch((signal) => getLocations(signal), []);
  const [files, setFiles] = useState([]);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const { register, handleSubmit, watch, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { ...customerDefaults, purpose: "sale", propertyType: "", city: brand.city || "", society: "", block: "", sizeValue: "", sizeUnit: "marla", expectedPrice: "", description: "" },
  });
  const { errors, isSubmitting } = formState;
  const city = watch("city");
  const cityDoc = (locations ?? []).find((c) => c.city.toLowerCase() === city?.trim().toLowerCase());

  const submit = handleSubmit(async (v) => {
    setError("");
    const size = toNumber(v.sizeValue);
    const price = toNumber(v.expectedPrice);
    const body = {
      customerName: v.customerName,
      phone: v.phone,
      ...(v.email && { email: v.email }),
      consentGiven: true,
      ...(v.website && { website: v.website }),
      listingRequestDetails: {
        propertyType: v.propertyType,
        purpose: v.purpose,
        location: { city: v.city, ...(v.society && { society: v.society }), ...(v.block && { block: v.block }) },
        ...(size > 0 && { size: { value: size, unit: v.sizeUnit } }),
        ...(price != null && { expectedPrice: price }),
        ...(v.description && { description: v.description }),
      },
    };
    try {
      await sendListingRequest(body, files);
      setSent(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(getErrorMessage(e));
    }
  });

  const wa = whatsappLink(brand.whatsappNumber, `Hi ${brand.agencyName}, I want to sell or rent out my property.`);
  const tel = telLink(brand.phone);

  return (
    <Wrap className="py-8">
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Sell or rent your property" }]} />
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-brass-text">For property owners</p>
          <h1 className="mt-2 text-[30px] font-bold leading-tight sm:text-[40px]">Sell or rent out your property with us</h1>
          <p className="mt-4 leading-relaxed text-ink-soft">Tell us about your house, plot, shop or apartment. We check it, agree a fair price with you and show it to serious buyers and tenants.</p>
          <h2 className="mt-8 text-[20px] font-bold">How it works</h2>
          <ol className="mt-4 flex flex-col gap-4">
            {[
              ["Send your details", "Fill in the form. It takes two minutes."],
              ["We call and visit", "An agent calls you, visits the property and takes photos."],
              ["We list and show it", "Your property goes on our website and we bring buyers or tenants."],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary font-bold text-white">{i + 1}</span>
                <span>
                  <span className="block font-semibold">{t}</span>
                  <span className="text-muted">{d}</span>
                </span>
              </li>
            ))}
          </ol>
          {(wa || tel) && (
            <div className="mt-8">
              <p className="mb-3 font-semibold">Prefer to talk?</p>
              <div className="flex flex-wrap gap-3">
                {wa && (
                  <a href={wa} target="_blank" rel="noreferrer" className={btn.whatsapp}>
                    <WhatsAppIcon /> WhatsApp
                  </a>
                )}
                {tel && (
                  <a href={tel} className={btn.outline}>
                    <PhoneIcon /> {displayPhone(brand.phone)}
                  </a>
                )}
              </div>
            </div>
          )}
        </div>

        <section className="rounded-[10px] border border-line bg-white p-5 sm:p-7" aria-labelledby="sell-form-title">
          <h2 id="sell-form-title" className="mb-5 text-[22px] font-bold">
            Your property details
          </h2>
          {sent ? (
            <SentMessage title="Thank you! We have your property details." text="An agent will call you within one working day to arrange a visit." testId="listing-request-sent" />
          ) : (
            <form onSubmit={submit} noValidate className="flex flex-col gap-4" data-testid="sell-form">
              <CustomerFields register={register} errors={errors} />
              <fieldset>
                <legend className="mb-2 text-[13px] font-medium text-ink-soft">I want to</legend>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    ["sale", "Sell"],
                    ["rent", "Rent out"],
                  ].map(([value, label]) => (
                    <label key={value} className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-md border border-field px-3.5 has-[:checked]:border-primary has-[:checked]:bg-chip-green">
                      <input type="radio" value={value} className="size-[18px] accent-primary" {...register("purpose")} />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <SelectField label="Property type" options={TYPE_OPTIONS} error={errors.propertyType?.message} {...register("propertyType")} />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <SuggestField label="City" options={(locations ?? []).map((c) => c.city)} error={errors.city?.message} {...register("city")} />
                <SuggestField label="Society / area" options={cityDoc?.societies?.map((s) => s.name) ?? []} error={errors.society?.message} {...register("society")} />
                <TextField label="Block (optional)" error={errors.block?.message} {...register("block")} />
              </div>
              <div className="grid grid-cols-[1fr_auto] gap-3 sm:grid-cols-[1fr_140px_1.4fr]">
                <TextField label="Size" inputMode="decimal" placeholder="e.g. 10" error={errors.sizeValue?.message} {...register("sizeValue")} />
                <SelectField label="Unit" options={AREA_UNIT_OPTIONS} {...register("sizeUnit")} />
                <TextField label="Expected price (PKR)" inputMode="numeric" placeholder="e.g. 25000000" className="col-span-2 sm:col-span-1" error={errors.expectedPrice?.message} {...register("expectedPrice")} />
              </div>
              <TextAreaField label="Description (optional)" rows={4} placeholder="Rooms, condition, corner, documents…" error={errors.description?.message} {...register("description")} />
              <PhotoPicker files={files} onChange={setFiles} max={3} />
              <ConsentAndHoneypot register={register} errors={errors} />
              <Alert>{error}</Alert>
              <Button type="submit" loading={isSubmitting} className="min-h-12 text-[15px]">
                Send my property details
              </Button>
            </form>
          )}
        </section>
      </div>
    </Wrap>
  );
}
