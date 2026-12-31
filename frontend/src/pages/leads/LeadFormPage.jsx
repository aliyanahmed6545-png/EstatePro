import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import useAuth from "../../hooks/useAuth.js";
import { createLead, getLead, updateLead } from "../../services/leadService.js";
import { listAgents } from "../../services/agentService.js";
import { getErrorMessage } from "../../services/api.js";
import { nameField } from "../../utils/validation.js";
import { normalizePhone, formatPhone } from "../../utils/phone.js";
import { MANUAL_SOURCE_OPTIONS, toDateInput, todayInput } from "../../utils/lead.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import TextField from "../../components/ui/TextField.jsx";
import SelectField from "../../components/ui/SelectField.jsx";
import TextAreaField from "../../components/ui/TextAreaField.jsx";
import Button from "../../components/ui/Button.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import FormSection from "../../components/properties/FormSection.jsx";
import ListingPicker from "../../components/leads/ListingPicker.jsx";

// Same rules as the backend (backend/src/validators/leadValidators.js); the backend checks again
const schema = z.object({
  customerName: nameField,
  phone: z
    .string()
    .trim()
    .min(1, "Phone is required")
    .refine((v) => normalizePhone(v) !== null, "Enter a valid phone number, e.g. 0300 1234567"),
  email: z.string().trim().max(254).refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email address"),
  source: z.string(),
  assignedAgent: z.string(),
  preferredVisitDate: z.string(),
  message: z.string().trim().max(3000, "At most 3000 characters"),
  note: z.string().trim().max(2000, "At most 2000 characters"),
});

const FIELDS = ["customerName", "phone", "email", "source", "assignedAgent", "preferredVisitDate", "message", "note"];

// /admin/leads/new, /agent/leads/new → record a WhatsApp / phone / walk-in inquiry
// /admin/leads/:id/edit, /agent/leads/:id/edit → correct the customer's details
export default function LeadFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user.role === "admin";
  const base = isAdmin ? "/admin/leads" : "/agent/leads";

  const [lead, setLead] = useState(null);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState("");
  const [agents, setAgents] = useState([]);
  const [listing, setListing] = useState(null);
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { customerName: "", phone: "", email: "", source: "whatsapp", assignedAgent: "", preferredVisitDate: "", message: "", note: "" },
  });

  useEffect(() => {
    if (!isEdit) return;
    const controller = new AbortController();
    getLead(id, { signal: controller.signal })
      .then((l) => {
        setLead(l);
        reset({
          customerName: l.customerName,
          phone: formatPhone(l.phoneNormalized),
          email: l.email ?? "",
          source: l.source,
          assignedAgent: "",
          preferredVisitDate: toDateInput(l.preferredVisitDate),
          message: l.message ?? "",
          note: "",
        });
      })
      .catch((e) => e.name !== "CanceledError" && setLoadError(e.response?.status === 404 ? "This lead doesn't exist or isn't assigned to you." : getErrorMessage(e)))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [id, isEdit, reset]);

  useEffect(() => {
    if (!isAdmin || isEdit) return;
    listAgents({ status: "active", limit: 100 })
      .then(({ agents: list }) => setAgents(list))
      .catch(() => setAgents([]));
  }, [isAdmin, isEdit]);

  const onSubmit = async (v) => {
    setServerError("");
    try {
      if (isEdit) {
        const changes = { customerName: v.customerName, phone: v.phone, email: v.email, message: v.message };
        // a past visit date can't be saved again, so send the date only when it changed
        if (v.preferredVisitDate !== toDateInput(lead.preferredVisitDate)) changes.preferredVisitDate = v.preferredVisitDate || null;
        await updateLead(id, changes);
        navigate(`${base}/${id}`, { state: { notice: "Customer details saved." } });
        return;
      }
      const body = {
        customerName: v.customerName,
        phone: v.phone,
        email: v.email || undefined,
        source: v.source,
        message: v.message || undefined,
        note: v.note || undefined,
        preferredVisitDate: v.preferredVisitDate || undefined,
        propertyId: listing?._id,
      };
      // Admin: "" = the listing's agent (or unassigned), "none" = unassigned, or a chosen agent
      if (isAdmin && v.assignedAgent) body.assignedAgent = v.assignedAgent === "none" ? null : v.assignedAgent;
      const saved = await createLead(body);
      navigate(`${base}/${saved._id}`, { replace: true, state: { notice: `Lead from ${saved.customerName} was recorded.` } });
    } catch (error) {
      const details = error.response?.data?.details ?? [];
      let placed = false;
      for (const { field, message } of details) {
        if (FIELDS.includes(field)) {
          setError(field, { type: "server", message });
          placed = true;
        }
      }
      setServerError(placed ? "Please fix the highlighted fields." : getErrorMessage(error));
    }
  };

  if (loading) {
    return (
      <p className="flex items-center gap-2 text-muted" role="status">
        <Spinner size={18} /> Loading lead…
      </p>
    );
  }
  if (loadError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert>{loadError}</Alert>
        <Link to={base} className="font-semibold text-primary">
          Back to leads
        </Link>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title={isEdit ? "Edit customer details" : "Record lead"}
        subtitle={isEdit ? lead.customerName : "A WhatsApp message, phone call or office visit. Website inquiries are saved automatically."}
        actions={
          <Link to={isEdit ? `${base}/${id}` : base} className="inline-flex min-h-11 items-center font-semibold text-primary">
            Cancel
          </Link>
        }
      />

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex max-w-3xl flex-col gap-4 pb-24 sm:pb-0">
        <FormSection title="Customer">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Name" autoComplete="off" error={errors.customerName?.message} {...register("customerName")} />
            <TextField label="Phone" type="tel" inputMode="tel" placeholder="0300 1234567" error={errors.phone?.message} {...register("phone")} />
            <TextField label="Email (optional)" type="email" error={errors.email?.message} {...register("email")} />
            {!isEdit && <SelectField label="How did they contact you?" options={MANUAL_SOURCE_OPTIONS} error={errors.source?.message} {...register("source")} />}
          </div>
        </FormSection>

        <FormSection title="Inquiry">
          <div className="flex flex-col gap-4">
            {!isEdit && <ListingPicker value={listing} onChange={setListing} />}
            <TextAreaField label="What do they want? (optional)" rows={3} error={errors.message?.message} {...register("message")} />
            <TextField
              label="Preferred visit date (optional)"
              type="date"
              min={todayInput()}
              className="sm:max-w-xs"
              error={errors.preferredVisitDate?.message}
              {...register("preferredVisitDate")}
            />
            {!isEdit && isAdmin && (
              <SelectField
                label="Agent"
                options={[
                  { value: "", label: listing ? "The listing's agent (if any)" : "Unassigned" },
                  ...(listing ? [{ value: "none", label: "Unassigned" }] : []),
                  ...agents.map((a) => ({ value: a._id, label: a.name })),
                ]}
                hint="You can change the agent later on the lead page."
                {...register("assignedAgent")}
              />
            )}
            {!isEdit && !isAdmin && <p className="text-[13px] text-muted">Leads you record are assigned to you.</p>}
            {!isEdit && <TextAreaField label="First note (optional)" rows={2} placeholder="e.g. Called at 4 pm, wants a visit on Saturday" error={errors.note?.message} {...register("note")} />}
          </div>
        </FormSection>

        <Alert>{serverError}</Alert>

        {/* Phones: the save button stays at the bottom of the screen */}
        <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white p-3 sm:static sm:border-0 sm:bg-transparent sm:p-0">
          <Button type="submit" loading={isSubmitting} className="w-full sm:w-auto">
            {isEdit ? "Save changes" : "Save lead"}
          </Button>
        </div>
      </form>
    </>
  );
}
