import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import useLocations from "../../hooks/useLocations.js";
import { getMyAgentProfile, updateMyAgentProfile } from "../../services/agentService.js";
import { getErrorMessage } from "../../services/api.js";
import { phoneField } from "../../utils/validation.js";
import { formatPhone } from "../../utils/phone.js";
import { AGENT_PUBLICATION_LABELS, AGENT_PUBLICATION_TONES, SPECIALTY_SUGGESTIONS, agentPublication } from "../../utils/agent.js";
import TextAreaField from "../ui/TextAreaField.jsx";
import TextField from "../ui/TextField.jsx";
import Button from "../ui/Button.jsx";
import Alert from "../ui/Alert.jsx";
import Badge from "../ui/Badge.jsx";
import Spinner from "../ui/Spinner.jsx";
import { CheckboxField } from "../properties/FormSection.jsx";
import TagsInput from "./TagsInput.jsx";

const schema = z.object({
  bio: z.string().trim().max(1000, "At most 1000 characters"),
  whatsappNumber: phoneField,
  specialties: z.array(z.string()).max(10),
  areasCovered: z.array(z.string()).max(20),
  showPhone: z.boolean(),
  showEmail: z.boolean(),
});

const toForm = (a) => ({
  bio: a.agentProfile?.bio ?? "",
  whatsappNumber: formatPhone(a.agentProfile?.whatsappNumber),
  specialties: a.agentProfile?.specialties ?? [],
  areasCovered: a.agentProfile?.areasCovered ?? [],
  showPhone: a.agentProfile?.showPhone ?? false,
  showEmail: a.agentProfile?.showEmail ?? false,
});

// Agent → My profile → Public profile (Module 5).
// Only these fields can be changed here; job title and "show on website" are decided by the Admin.
export default function MyAgentProfileForm() {
  const { locations } = useLocations();
  const [me, setMe] = useState(null);
  const [message, setMessage] = useState({ tone: "success", text: "" });

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  useEffect(() => {
    getMyAgentProfile()
      .then((a) => {
        setMe(a);
        reset(toForm(a));
      })
      .catch((e) => setMessage({ tone: "error", text: getErrorMessage(e) }));
  }, [reset]);

  const onSubmit = async (v) => {
    setMessage({ text: "" });
    try {
      const saved = await updateMyAgentProfile({ ...v, bio: v.bio || null, whatsappNumber: v.whatsappNumber || null });
      setMe(saved);
      reset(toForm(saved));
      setMessage({ tone: "success", text: "Your public profile was saved." });
    } catch (e) {
      setMessage({ tone: "error", text: getErrorMessage(e) });
    }
  };

  const areaSuggestions = [...new Set(locations.flatMap((c) => c.societies.map((s) => s.name)))].slice(0, 12);

  if (!me) {
    return (
      <section className="rounded-[10px] border border-line bg-white p-5 sm:p-6">
        {message.text ? (
          <Alert tone={message.tone}>{message.text}</Alert>
        ) : (
          <p className="flex items-center gap-2 text-muted" role="status">
            <Spinner size={16} /> Loading your public profile…
          </p>
        )}
      </section>
    );
  }

  const pub = agentPublication(me);

  return (
    <section className="rounded-[10px] border border-line bg-white p-5 sm:p-6 xl:col-span-2" aria-labelledby="public-profile-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="public-profile-title" className="text-[17px] font-semibold">
          Public profile
        </h2>
        <Badge tone={AGENT_PUBLICATION_TONES[pub]}>{AGENT_PUBLICATION_LABELS[pub]}</Badge>
      </div>
      <p className="mt-0.5 text-[13px] text-muted">
        What customers see about you on the website. Your job title ({me.agentProfile?.designation || "not set"}) and whether the profile is shown are decided by the admin.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 grid gap-4 lg:grid-cols-2">
        <Alert tone={message.tone} className="lg:col-span-2">
          {message.text}
        </Alert>
        <TextAreaField label="About you" rows={4} className="lg:col-span-2" placeholder="Experience, languages, areas you know best" error={errors.bio?.message} {...register("bio")} />
        <Controller
          control={control}
          name="specialties"
          render={({ field }) => <TagsInput label="Specialties" value={field.value} onChange={field.onChange} suggestions={SPECIALTY_SUGGESTIONS} max={10} maxLength={40} placeholder="Another specialty" />}
        />
        <Controller
          control={control}
          name="areasCovered"
          render={({ field }) => <TagsInput label="Areas covered" value={field.value} onChange={field.onChange} suggestions={areaSuggestions} max={20} maxLength={60} placeholder="Another area" />}
        />
        <TextField label="WhatsApp number (optional)" type="tel" placeholder="0300 1234567" error={errors.whatsappNumber?.message} {...register("whatsappNumber")} />
        <div>
          <CheckboxField label="Show my phone number on the website" {...register("showPhone")} />
          <CheckboxField label="Show my email on the website" {...register("showEmail")} />
        </div>
        <div className="lg:col-span-2">
          <Button type="submit" loading={isSubmitting}>
            Save public profile
          </Button>
        </div>
      </form>
    </section>
  );
}
