import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import TextField from "../ui/TextField.jsx";
import TextAreaField from "../ui/TextAreaField.jsx";
import Button from "../ui/Button.jsx";
import Alert from "../ui/Alert.jsx";
import useBrand from "../../hooks/useBrand.js";
import { sendInquiry } from "../../services/publicService.js";
import { getErrorMessage, applyFieldErrors } from "../../services/api.js";
import { normalizePhone } from "../../utils/phone.js";

// The website "Send inquiry" form. On submit → POST /api/public/inquiries → the server saves a Lead
// (inquiryType worked out from the reference code: property / standalone_plot / project_unit, or project
// from projectSlug, or general_contact when neither is sent). It then appears in Dashboard → Leads as "New".

const todayPk = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());

const schema = z.object({
  customerName: z.string().trim().min(2, "Please enter your name").max(100),
  phone: z.string().trim().refine((v) => normalizePhone(v) !== null, "Enter a valid phone number, e.g. 0300 1234567"),
  email: z.string().trim().max(254).refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email"),
  preferredVisitDate: z.string(),
  message: z.string().trim().max(2000, "At most 2000 characters"),
  consentGiven: z.literal(true, { error: "Please tick this box so we can contact you" }),
  website: z.string(), // honeypot: hidden from people, bots fill it
});

const FIELDS = ["customerName", "phone", "email", "preferredVisitDate", "message", "consentGiven"];

// target: { referenceCode } | { projectSlug } | {} (general contact)
export default function InquiryForm({ target = {}, defaultMessage = "", showVisitDate = true, requireMessage = false, onDone, idPrefix = "inq" }) {
  const { agencyName } = useBrand();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  // A general message (no listing) needs some text: a field rule, so its error shows together with the others
  const finalSchema = requireMessage ? schema.extend({ message: z.string().trim().min(5, "Please write your message (at least 5 characters)").max(2000, "At most 2000 characters") }) : schema;
  const { register, handleSubmit, setError: setFieldError, formState } = useForm({
    resolver: zodResolver(finalSchema),
    defaultValues: { customerName: "", phone: "", email: "", preferredVisitDate: "", message: defaultMessage, consentGiven: false, website: "" },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (v) => {
    setError("");
    const body = {
      customerName: v.customerName,
      phone: v.phone,
      consentGiven: true,
      ...target,
      ...(v.email && { email: v.email }),
      ...(v.message && { message: v.message }),
      ...(showVisitDate && v.preferredVisitDate && { preferredVisitDate: v.preferredVisitDate }),
      ...(v.website && { website: v.website }),
    };
    try {
      await sendInquiry(body);
      setSent(true);
      onDone?.();
    } catch (e) {
      applyFieldErrors(e, setFieldError, FIELDS);
      setError(getErrorMessage(e));
    }
  });

  if (sent) {
    return (
      <div role="status" className="rounded-md bg-success-bg p-4 text-success" data-testid="inquiry-sent">
        <p className="font-semibold">Thank you! Your inquiry has been sent.</p>
        <p className="mt-1 text-[14px]">An agent will call you back, usually the same day.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3.5" data-testid="inquiry-form">
      <TextField label="Your name" autoComplete="name" error={errors.customerName?.message} {...register("customerName")} />
      <TextField label="Phone number" type="tel" autoComplete="tel" placeholder="0300 1234567" error={errors.phone?.message} {...register("phone")} />
      <TextField label="Email (optional)" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
      {showVisitDate && <TextField label="Preferred visit date (optional)" type="date" min={todayPk()} error={errors.preferredVisitDate?.message} {...register("preferredVisitDate")} />}
      <TextAreaField label={requireMessage ? "Message" : "Message (optional)"} rows={3} error={errors.message?.message} {...register("message")} />
      {/* Honeypot: invisible to people and screen readers */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor={`${idPrefix}-website`}>Website</label>
        <input id={`${idPrefix}-website`} tabIndex={-1} autoComplete="off" {...register("website")} />
      </div>
      <label className="flex min-h-11 cursor-pointer items-start gap-2.5 text-[14px] text-ink-soft">
        <input type="checkbox" className="mt-1 size-[18px] shrink-0 accent-primary" aria-invalid={errors.consentGiven ? true : undefined} {...register("consentGiven")} />
        <span>
          I agree that {agencyName} may contact me about this inquiry. See our{" "}
          <a href="/privacy" target="_blank" rel="noreferrer" className="font-semibold">
            privacy policy
          </a>
          .
        </span>
      </label>
      {errors.consentGiven && <p className="-mt-2 text-[13px] text-error">{errors.consentGiven.message}</p>}
      <Alert>{error}</Alert>
      <Button type="submit" loading={isSubmitting} className="min-h-12 text-[15px]">
        Send inquiry
      </Button>
    </form>
  );
}
