import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { createAgent, getAgent, updateAgent, uploadAgentAvatar } from "../../services/agentService.js";
import { applyFieldErrors, getErrorMessage } from "../../services/api.js";
import useLocations from "../../hooks/useLocations.js";
import { emailField, nameField, phoneField, newPasswordField } from "../../utils/validation.js";
import { formatPhone } from "../../utils/phone.js";
import { AGENT_PUBLICATION_OPTIONS, SPECIALTY_SUGGESTIONS } from "../../utils/agent.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import TextField from "../../components/ui/TextField.jsx";
import PasswordField from "../../components/ui/PasswordField.jsx";
import SelectField from "../../components/ui/SelectField.jsx";
import TextAreaField from "../../components/ui/TextAreaField.jsx";
import Button from "../../components/ui/Button.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import FormSection, { CheckboxField } from "../../components/properties/FormSection.jsx";
import TagsInput from "../../components/agents/TagsInput.jsx";
import AgentAvatar from "../../components/agents/AgentAvatar.jsx";

const baseSchema = z.object({
  name: nameField,
  email: emailField,
  phone: phoneField,
  designation: z.string().trim().max(80, "At most 80 characters"),
  bio: z.string().trim().max(1000, "At most 1000 characters"),
  whatsappNumber: phoneField,
  specialties: z.array(z.string()).max(10),
  areasCovered: z.array(z.string()).max(20),
  showPhone: z.boolean(),
  showEmail: z.boolean(),
  publicationStatus: z.enum(["draft", "published", "archived"]),
});
const createSchema = baseSchema.extend({ password: newPasswordField });

const EMPTY = {
  name: "",
  email: "",
  phone: "",
  password: "",
  designation: "",
  bio: "",
  whatsappNumber: "",
  specialties: [],
  areasCovered: [],
  showPhone: false,
  showEmail: false,
  publicationStatus: "draft",
};

// server field name → form field name
const SERVER_FIELDS = { "agentProfile.designation": "designation", "agentProfile.bio": "bio", "agentProfile.whatsappNumber": "whatsappNumber" };

const toForm = (a) => ({
  ...EMPTY,
  name: a.name,
  email: a.email,
  phone: formatPhone(a.phone),
  designation: a.agentProfile?.designation ?? "",
  bio: a.agentProfile?.bio ?? "",
  whatsappNumber: formatPhone(a.agentProfile?.whatsappNumber),
  specialties: a.agentProfile?.specialties ?? [],
  areasCovered: a.agentProfile?.areasCovered ?? [],
  showPhone: a.agentProfile?.showPhone ?? false,
  showEmail: a.agentProfile?.showEmail ?? false,
  publicationStatus: a.agentProfile?.publicationStatus ?? "draft",
});

// Admin → Add agent (/admin/agents/new) and Edit agent (/admin/agents/:id/edit)
export default function AgentFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { locations } = useLocations();
  const [agent, setAgent] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [serverError, setServerError] = useState("");
  const [photo, setPhoto] = useState(null); // a chosen file, uploaded after saving
  const [preview, setPreview] = useState("");
  const fileRef = useRef(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(isEdit ? baseSchema : createSchema), defaultValues: EMPTY });

  useEffect(() => {
    if (!isEdit) return;
    getAgent(id)
      .then((a) => {
        setAgent(a);
        reset(toForm(a));
      })
      .catch((e) => setLoadError(getErrorMessage(e)));
  }, [id, isEdit, reset]);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  // every society of the agency, offered as "areas covered" suggestions
  const areaSuggestions = [...new Set(locations.flatMap((c) => c.societies.map((s) => s.name)))].slice(0, 12);

  const pickPhoto = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return setServerError("The photo must be JPG, PNG or WebP.");
    if (file.size > 5 * 1024 * 1024) return setServerError("The photo must be at most 5 MB.");
    setServerError("");
    setPhoto(file);
    setPreview(URL.createObjectURL(file));
  };

  const onSubmit = async (v) => {
    setServerError("");
    const agentProfile = {
      designation: v.designation || null,
      bio: v.bio || null,
      whatsappNumber: v.whatsappNumber || null,
      specialties: v.specialties,
      areasCovered: v.areasCovered,
      showPhone: v.showPhone,
      showEmail: v.showEmail,
      publicationStatus: v.publicationStatus,
    };
    const payload = { name: v.name, email: v.email, phone: v.phone || null, agentProfile };
    try {
      let saved = isEdit ? await updateAgent(id, payload) : await createAgent({ ...payload, password: v.password });
      let notice = isEdit ? `${saved.name} was updated.` : `${saved.name} was added. Share the password with them.`;
      if (photo) {
        try {
          saved = await uploadAgentAvatar(saved._id, photo);
        } catch (e) {
          notice += ` The photo could not be uploaded: ${getErrorMessage(e)}`;
        }
      }
      navigate(`/admin/agents/${saved._id}`, { state: { notice } });
    } catch (error) {
      if (error.response?.status === 409) {
        setError("email", { type: "server", message: "This email is already used by another user" });
      } else {
        const details = error.response?.data?.details;
        if (Array.isArray(details)) {
          const mapped = details.map((d) => ({ ...d, field: SERVER_FIELDS[d.field] ?? d.field }));
          if (applyFieldErrors({ response: { data: { details: mapped } } }, setError, Object.keys(EMPTY))) return;
        }
        setServerError(getErrorMessage(error));
      }
    }
  };

  if (loadError) return <Alert>{loadError}</Alert>;
  if (isEdit && !agent) {
    return (
      <p className="flex items-center gap-2 text-muted" role="status">
        <Spinner size={18} /> Loading agent…
      </p>
    );
  }

  const shownPhoto = preview ? { name: agent?.name, avatar: { url: preview } } : agent;

  return (
    <>
      <PageHeader
        title={isEdit ? `Edit ${agent.name}` : "Add agent"}
        subtitle={isEdit ? agent.email : "The agent can log in with this email and password"}
        actions={
          <Link to={isEdit ? `/admin/agents/${id}` : "/admin/agents"} className="inline-flex min-h-11 items-center font-semibold text-primary">
            Cancel
          </Link>
        }
      />

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex max-w-3xl flex-col gap-4 pb-24">
        <Alert>{serverError}</Alert>

        <FormSection title="Account" description="Used to log in to the dashboard. Email and phone stay private unless you show them below.">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Full name" autoComplete="off" error={errors.name?.message} {...register("name")} />
            <TextField label="Email" type="email" autoComplete="off" error={errors.email?.message} {...register("email")} />
            <TextField label="Phone (optional)" type="tel" placeholder="0300 1234567" error={errors.phone?.message} {...register("phone")} />
            {!isEdit && (
              <PasswordField
                label="First password"
                autoComplete="new-password"
                hint="At least 8 characters, with a letter and a number."
                error={errors.password?.message}
                {...register("password")}
              />
            )}
          </div>
        </FormSection>

        <FormSection title="Photo" description="Shown on the agent's public profile. JPG, PNG or WebP, up to 5 MB.">
          <div className="flex flex-wrap items-center gap-4">
            <AgentAvatar user={shownPhoto ?? { name: "?" }} size="lg" />
            <div className="flex flex-col gap-2">
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pickPhoto} data-testid="avatar-input" />
              <Button variant="secondary" onClick={() => fileRef.current?.click()}>
                {shownPhoto?.avatar?.url ? "Change photo" : "Choose photo"}
              </Button>
              {photo && <p className="text-[13px] text-muted">Uploaded when you save.</p>}
            </div>
          </div>
        </FormSection>

        <FormSection title="Public profile" description="What customers see on the agent's page of the website.">
          <div className="flex flex-col gap-4">
            <TextField label="Job title (optional)" placeholder="Senior Property Consultant" error={errors.designation?.message} {...register("designation")} />
            <TextAreaField label="About (optional)" rows={4} placeholder="Experience, languages, what they help customers with" error={errors.bio?.message} {...register("bio")} />
            <Controller
              control={control}
              name="specialties"
              render={({ field }) => (
                <TagsInput label="Specialties" value={field.value} onChange={field.onChange} suggestions={SPECIALTY_SUGGESTIONS} max={10} maxLength={40} placeholder="Another specialty" />
              )}
            />
            <Controller
              control={control}
              name="areasCovered"
              render={({ field }) => (
                <TagsInput
                  label="Areas covered"
                  value={field.value}
                  onChange={field.onChange}
                  suggestions={areaSuggestions}
                  max={20}
                  maxLength={60}
                  placeholder="Another area"
                  hint="Customers and staff can search agents by area."
                />
              )}
            />
            <TextField
              label="WhatsApp number (optional)"
              type="tel"
              placeholder="0300 1234567"
              hint="Empty = customers use the agency's WhatsApp number."
              error={errors.whatsappNumber?.message}
              {...register("whatsappNumber")}
            />
            <div>
              <CheckboxField label="Show phone number on the website" {...register("showPhone")} />
              <CheckboxField label="Show email on the website" {...register("showEmail")} />
            </div>
            <SelectField
              label="Website"
              options={AGENT_PUBLICATION_OPTIONS}
              hint="Only published profiles of active agents appear on the website."
              error={errors.publicationStatus?.message}
              {...register("publicationStatus")}
            />
          </div>
        </FormSection>

        {/* Save bar: stays at the bottom of the screen while scrolling */}
        <div className="sticky bottom-0 z-10 -mx-4 flex justify-end gap-2.5 border-t border-line bg-white/95 px-4 py-3 sm:mx-0 sm:rounded-[10px] sm:border">
          <Link to={isEdit ? `/admin/agents/${id}` : "/admin/agents"} className="inline-flex min-h-11 items-center rounded-md px-4 font-semibold text-primary">
            Cancel
          </Link>
          <Button type="submit" loading={isSubmitting}>
            {isEdit ? "Save changes" : "Add agent"}
          </Button>
        </div>
      </form>
    </>
  );
}
