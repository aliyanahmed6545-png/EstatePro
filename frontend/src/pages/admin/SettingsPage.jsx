import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Button from "../../components/ui/Button.jsx";
import TextField from "../../components/ui/TextField.jsx";
import TextAreaField from "../../components/ui/TextAreaField.jsx";
import { LoadingBlock } from "../../components/dashboard/DashboardParts.jsx";
import LocationsPage from "./LocationsPage.jsx";
import useBrand from "../../hooks/useBrand.js";
import { getSettings, updateSettings, uploadLogo, removeLogo } from "../../services/dashboardService.js";
import { getErrorMessage, applyFieldErrors } from "../../services/api.js";
import { normalizePhone, formatPhone } from "../../utils/phone.js";
import { phoneField } from "../../utils/validation.js";

// Module 8 — Agency settings (Admin). One settings document per agency; every tab saves ONLY the fields that changed.
// The public website, WhatsApp buttons, the portfolio "Built by" and new reference codes all read from here.

const TABS = [
  { key: "profile", label: "Agency profile" },
  { key: "contact", label: "Contact & WhatsApp" },
  { key: "locations", label: "Locations" },
  { key: "seo", label: "SEO & theme" },
];

const httpsField = z.string().trim().max(300).refine((v) => v === "" || /^https:\/\/\S+\.\S+$/i.test(v), "Use a full https:// link");
const hexField = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Use a colour like #0E3B2E");
const SOCIAL = [
  ["facebook", "Facebook"],
  ["instagram", "Instagram"],
  ["youtube", "YouTube"],
  ["tiktok", "TikTok"],
  ["linkedin", "LinkedIn"],
  ["x", "X (Twitter)"],
];

const FORMS = {
  profile: {
    schema: z.object({
      agencyName: z.string().trim().min(2, "At least 2 characters").max(120),
      constructionBrandName: z.string().trim().max(100),
      description: z.string().trim().max(2000, "At most 2000 characters"),
      referenceCodePrefix: z.string().trim().regex(/^[A-Za-z]{2,5}$/, "Use 2 to 5 letters, e.g. EP"),
    }),
    values: (s) => ({ agencyName: s.agencyName ?? "", constructionBrandName: s.constructionBrandName ?? "", description: s.description ?? "", referenceCodePrefix: s.referenceCodePrefix ?? "" }),
  },
  contact: {
    schema: z.object({
      email: z.string().trim().max(254).refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email"),
      phone: phoneField,
      whatsappNumber: phoneField,
      address: z.string().trim().max(300),
      city: z.string().trim().max(60),
      ...Object.fromEntries(SOCIAL.map(([k]) => [`social_${k}`, httpsField])),
    }),
    values: (s) => ({
      email: s.email ?? "",
      phone: formatPhone(s.phone),
      whatsappNumber: formatPhone(s.whatsappNumber),
      address: s.address ?? "",
      city: s.city ?? "",
      ...Object.fromEntries(SOCIAL.map(([k]) => [`social_${k}`, s.socialLinks?.[k] ?? ""])),
    }),
  },
  seo: {
    schema: z.object({
      seoTitle: z.string().trim().max(70, "At most 70 characters (search engines cut longer titles)"),
      seoDescription: z.string().trim().max(160, "At most 160 characters"),
      primaryColor: hexField,
      accentColor: hexField,
    }),
    values: (s) => ({ seoTitle: s.seoTitle ?? "", seoDescription: s.seoDescription ?? "", primaryColor: s.theme?.primaryColor ?? "#0E3B2E", accentColor: s.theme?.accentColor ?? "#C9A45C" }),
  },
};

// Form values → API body with ONLY the changed fields (social_* → socialLinks, colours → theme)
const toBody = (values, dirty) => {
  const body = {};
  for (const key of Object.keys(dirty)) {
    const value = values[key];
    if (key.startsWith("social_")) (body.socialLinks ??= {})[key.slice(7)] = value;
    else if (key === "primaryColor" || key === "accentColor") (body.theme ??= {})[key] = value;
    else body[key] = value;
  }
  return body;
};
// Server field names → form field names
const formField = (field) => field.replace(/^socialLinks\./, "social_").replace(/^theme\./, "");

function TabForm({ tab, settings, onSaved, children }) {
  const { schema, values } = FORMS[tab];
  const form = useForm({ resolver: zodResolver(schema), defaultValues: values(settings) });
  const { handleSubmit, formState, reset, setError } = form;
  const { dirtyFields } = formState; // read during render so React Hook Form tracks which fields changed
  const [message, setMessage] = useState({ tone: "", text: "" });

  const submit = handleSubmit(async (data) => {
    setMessage({ tone: "", text: "" });
    const body = toBody(data, dirtyFields);
    if (Object.keys(body).length === 0) return setMessage({ tone: "info", text: "Nothing changed." });
    try {
      const saved = await updateSettings(body);
      onSaved(saved);
      reset(values(saved));
      setMessage({ tone: "success", text: "Settings saved." });
    } catch (e) {
      const details = e?.response?.data?.details;
      if (Array.isArray(details)) {
        const renamed = details.map((d) => ({ ...d, field: formField(d.field) }));
        applyFieldErrors({ response: { data: { details: renamed } } }, setError, Object.keys(values(settings)));
      }
      setMessage({ tone: "error", text: getErrorMessage(e) });
    }
  });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4" data-testid={`settings-form-${tab}`}>
      {children(form)}
      <Alert tone={message.tone || "error"}>{message.text}</Alert>
      <div className="flex flex-wrap gap-2.5">
        <Button type="submit" loading={formState.isSubmitting}>
          Save changes
        </Button>
        <Button variant="secondary" onClick={() => reset(values(settings))} disabled={!formState.isDirty}>
          Undo changes
        </Button>
      </div>
    </form>
  );
}

function LogoBox({ settings, onSaved }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (action) => {
    setBusy(true);
    setError("");
    try {
      onSaved(await action());
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };
  return (
    <div className="flex flex-col gap-2" data-testid="logo-box">
      <p className="text-[13px] font-medium text-ink-soft">Logo</p>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex size-20 items-center justify-center overflow-hidden rounded-md border border-line bg-subtle">
          {settings.logo?.url ? <img src={settings.logo.url} alt="Agency logo" className="max-h-full max-w-full object-contain" /> : <span className="text-[12px] text-muted">No logo</span>}
        </div>
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-md border border-btn-line bg-white px-4 text-sm font-semibold hover:bg-subtle">
          {busy ? "Uploading…" : settings.logo ? "Replace logo" : "Upload logo"}
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(e) => e.target.files?.[0] && run(() => uploadLogo(e.target.files[0]))} />
        </label>
        {settings.logo && (
          <Button variant="danger" disabled={busy} onClick={() => run(removeLogo)}>
            Remove
          </Button>
        )}
      </div>
      <p className="text-[13px] text-muted">JPG, PNG or WebP, up to 5 MB. A square or wide logo on a plain background works best.</p>
      <Alert>{error}</Alert>
    </div>
  );
}

export default function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.key === params.get("tab")) ? params.get("tab") : "profile";
  const [state, setState] = useState({ loading: true, error: "", settings: null });

  useEffect(() => {
    const controller = new AbortController();
    getSettings({ signal: controller.signal })
      .then((settings) => setState({ loading: false, error: "", settings }))
      .catch((e) => e.name !== "CanceledError" && setState({ loading: false, error: getErrorMessage(e), settings: null }));
    return () => controller.abort();
  }, []);

  const { updateBrand } = useBrand();
  const onSaved = (settings) => {
    setState((s) => ({ ...s, settings }));
    updateBrand(settings); // sidebar, top bar and tab title change at once
  };
  const s = state.settings;

  return (
    <>
      <PageHeader title="Settings" subtitle="Agency details used across the dashboard and the public website" />
      <div role="tablist" aria-label="Settings sections" className="mb-4 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setParams(t.key === "profile" ? {} : { tab: t.key }, { replace: true })}
            className={`min-h-11 shrink-0 cursor-pointer whitespace-nowrap border-b-2 px-3 text-sm font-semibold ${tab === t.key ? "border-primary text-primary" : "border-transparent text-ink-soft hover:text-ink"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Alert>{state.error}</Alert>
      {state.loading && <LoadingBlock text="Loading settings…" />}

      {tab === "locations" && <LocationsPage embedded />}

      {s && tab !== "locations" && (
        <div role="tabpanel" className="max-w-3xl rounded-[10px] border border-line bg-white p-4 sm:p-5">
          {tab === "profile" && (
            <div className="flex flex-col gap-5">
              <LogoBox settings={s} onSaved={onSaved} />
              <TabForm key="profile" tab="profile" settings={s} onSaved={onSaved}>
                {({ register, formState: { errors } }) => (
                  <>
                    <TextField label="Agency name" error={errors.agencyName?.message} {...register("agencyName")} />
                    <TextField label="Construction brand name" hint={'Shown as "Built by …" in the construction portfolio. Empty = agency name.'} error={errors.constructionBrandName?.message} {...register("constructionBrandName")} />
                    <TextAreaField label="About the agency" rows={5} hint="Shown on the About page." error={errors.description?.message} {...register("description")} />
                    <TextField label="Reference code prefix" className="max-w-xs" hint="New listings get codes like EP-1043. Existing codes never change." error={errors.referenceCodePrefix?.message} {...register("referenceCodePrefix")} />
                  </>
                )}
              </TabForm>
            </div>
          )}

          {tab === "contact" && (
            <TabForm key="contact" tab="contact" settings={s} onSaved={onSaved}>
              {({ register, watch, formState: { errors } }) => {
                const wa = normalizePhone(watch("whatsappNumber"));
                return (
                  <>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <TextField label="Phone (Call now)" type="tel" placeholder="0300 1234567" error={errors.phone?.message} {...register("phone")} />
                      <TextField label="WhatsApp business number" type="tel" placeholder="0300 1234567" error={errors.whatsappNumber?.message} {...register("whatsappNumber")} />
                    </div>
                    {wa && (
                      <p className="text-[13px] text-muted" data-testid="wa-preview">
                        WhatsApp buttons will open <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="font-semibold text-primary">wa.me/{wa}</a>
                      </p>
                    )}
                    <TextField label="Email" type="email" error={errors.email?.message} {...register("email")} />
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-[2fr_1fr]">
                      <TextField label="Office address" error={errors.address?.message} {...register("address")} />
                      <TextField label="City" error={errors.city?.message} {...register("city")} />
                    </div>
                    <fieldset className="flex flex-col gap-3">
                      <legend className="mb-2 text-[15px] font-semibold">Social links</legend>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {SOCIAL.map(([k, label]) => (
                          <TextField key={k} label={label} type="url" placeholder="https://" error={errors[`social_${k}`]?.message} {...register(`social_${k}`)} />
                        ))}
                      </div>
                    </fieldset>
                  </>
                );
              }}
            </TabForm>
          )}

          {tab === "seo" && (
            <TabForm key="seo" tab="seo" settings={s} onSaved={onSaved}>
              {({ register, watch, formState: { errors } }) => (
                <>
                  <TextField label="SEO title" hint={`${watch("seoTitle").length}/70 · the title Google shows`} error={errors.seoTitle?.message} {...register("seoTitle")} />
                  <TextAreaField label="SEO description" rows={3} hint={`${watch("seoDescription").length}/160 · the text under the title in Google`} error={errors.seoDescription?.message} {...register("seoDescription")} />
                  <fieldset>
                    <legend className="mb-2 text-[15px] font-semibold">Website colours</legend>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {[
                        ["primaryColor", "Main colour (buttons, links)"],
                        ["accentColor", "Accent colour (small highlights)"],
                      ].map(([k, label]) => (
                        <div key={k} className="flex items-end gap-2">
                          <span className="mb-1 size-10 shrink-0 rounded-md border border-line" style={{ background: /^#[0-9a-f]{6}$/i.test(watch(k)) ? watch(k) : "transparent" }} aria-hidden="true" />
                          <TextField label={label} className="flex-1" placeholder="#0E3B2E" error={errors[k]?.message} {...register(k)} />
                        </div>
                      ))}
                    </div>
                  </fieldset>
                </>
              )}
            </TabForm>
          )}
        </div>
      )}
    </>
  );
}
