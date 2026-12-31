import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Button from "../../components/ui/Button.jsx";
import Badge from "../../components/ui/Badge.jsx";
import Modal from "../../components/ui/Modal.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import TextField from "../../components/ui/TextField.jsx";
import TextAreaField from "../../components/ui/TextAreaField.jsx";
import SelectField from "../../components/ui/SelectField.jsx";
import { LoadingBlock } from "../../components/dashboard/DashboardParts.jsx";
import { listTestimonials, createTestimonial, updateTestimonial, deleteTestimonial, uploadTestimonialPhoto, removeTestimonialPhoto } from "../../services/dashboardService.js";
import { getErrorMessage, applyFieldErrors } from "../../services/api.js";
import { PUBLICATION_LABELS, PUBLICATION_TONES, PUBLICATION_OPTIONS } from "../../utils/property.js";

// Module 8 — Testimonials (Admin). Only "published" ones appear on the website, in display order.

const schema = z.object({
  customerName: z.string().trim().min(2, "At least 2 characters").max(100),
  locationNote: z.string().trim().max(120),
  text: z.string().trim().min(10, "At least 10 characters").max(1000, "At most 1000 characters"),
  rating: z.string(), // "" = no stars
  publicationStatus: z.enum(["draft", "published", "archived"]),
  displayOrder: z.coerce.number({ error: "Enter a number" }).int("Whole number").min(0).max(9999),
});
const FIELDS = Object.keys(schema.shape);
const RATING_OPTIONS = [{ value: "", label: "No stars" }, ...[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} star${n > 1 ? "s" : ""}` }))];
const FILTERS = [{ value: "", label: "All" }, ...PUBLICATION_OPTIONS];

const toForm = (t) => ({
  customerName: t?.customerName ?? "",
  locationNote: t?.locationNote ?? "",
  text: t?.text ?? "",
  rating: t?.rating ? String(t.rating) : "",
  publicationStatus: t?.publicationStatus ?? "draft",
  displayOrder: t?.displayOrder ?? 100,
});

function TestimonialForm({ testimonial, onDone }) {
  const { register, handleSubmit, setError, formState } = useForm({ resolver: zodResolver(schema), defaultValues: toForm(testimonial) });
  const { errors, isSubmitting } = formState;
  const [error, setErr] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [current, setCurrent] = useState(testimonial);

  const submit = handleSubmit(async (values) => {
    setErr("");
    const body = { ...values, rating: values.rating ? Number(values.rating) : null };
    try {
      const saved = current ? await updateTestimonial(current._id, body) : await createTestimonial(body);
      onDone(saved);
    } catch (e) {
      applyFieldErrors(e, setError, FIELDS);
      setErr(getErrorMessage(e));
    }
  });

  const photo = async (action) => {
    setPhotoBusy(true);
    setErr("");
    try {
      setCurrent(await action());
    } catch (e) {
      setErr(getErrorMessage(e));
    } finally {
      setPhotoBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4" data-testid="testimonial-form">
      <TextField label="Customer name" error={errors.customerName?.message} {...register("customerName")} />
      <TextField label="What they bought / where (optional)" placeholder="Bought a 10 Marla house in DHA" error={errors.locationNote?.message} {...register("locationNote")} />
      <TextAreaField label="What the customer said" rows={4} error={errors.text?.message} {...register("text")} />
      <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-3">
        <SelectField label="Rating" options={RATING_OPTIONS} {...register("rating")} />
        <SelectField label="Website status" options={PUBLICATION_OPTIONS} {...register("publicationStatus")} />
        <TextField label="Order" type="number" min="0" hint="1 = shown first" error={errors.displayOrder?.message} {...register("displayOrder")} />
      </div>
      {current && (
        <div className="flex flex-wrap items-center gap-3">
          {current.photo?.url ? <img src={current.photo.url} alt="" className="size-14 rounded-full object-cover" /> : <span className="text-[13px] text-muted">No photo</span>}
          <label className="inline-flex min-h-11 cursor-pointer items-center rounded-md border border-btn-line bg-white px-4 text-sm font-semibold hover:bg-subtle">
            {photoBusy ? "Uploading…" : current.photo ? "Replace photo" : "Add photo (optional)"}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={photoBusy} onChange={(e) => e.target.files?.[0] && photo(() => uploadTestimonialPhoto(current._id, e.target.files[0]))} />
          </label>
          {current.photo && (
            <Button variant="danger" disabled={photoBusy} onClick={() => photo(() => removeTestimonialPhoto(current._id))}>
              Remove photo
            </Button>
          )}
        </div>
      )}
      {!current && <p className="text-[13px] text-muted">You can add the customer&apos;s photo after saving.</p>}
      <Alert>{error}</Alert>
      <div className="flex flex-wrap justify-end gap-2.5">
        <Button variant="secondary" onClick={() => onDone(current !== testimonial ? current : null)}>
          Close
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {current ? "Save" : "Add testimonial"}
        </Button>
      </div>
    </form>
  );
}

export default function TestimonialsPage() {
  const [filter, setFilter] = useState("");
  const [state, setState] = useState({ loading: true, error: "", items: [] });
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new, object = edit
  const [deleting, setDeleting] = useState(null);
  const [delState, setDelState] = useState({ loading: false, error: "" });
  const [notice, setNotice] = useState("");

  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: "" }));
    listTestimonials({ publicationStatus: filter, limit: 50 })
      .then(({ testimonials }) => setState({ loading: false, error: "", items: testimonials }))
      .catch((e) => setState({ loading: false, error: getErrorMessage(e), items: [] }));
  }, [filter]);
  useEffect(load, [load]);

  const done = (saved) => {
    setEditing(undefined);
    if (saved) {
      setNotice(`Saved testimonial by ${saved.customerName}.`);
      load();
    }
  };

  const confirmDelete = async () => {
    setDelState({ loading: true, error: "" });
    try {
      await deleteTestimonial(deleting._id);
      setNotice(`Deleted testimonial by ${deleting.customerName}.`);
      setDeleting(null);
      setDelState({ loading: false, error: "" });
      load();
    } catch (e) {
      setDelState({ loading: false, error: getErrorMessage(e) });
    }
  };

  return (
    <>
      <PageHeader title="Testimonials" subtitle="What customers say. Only published ones show on the website." actions={<Button onClick={() => setEditing(null)}>Add testimonial</Button>} />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SelectField label="Show" options={FILTERS} value={filter} onChange={(e) => setFilter(e.target.value)} className="w-48" />
      </div>
      <Alert tone="success" className="mb-3">{notice}</Alert>
      <Alert>{state.error}</Alert>
      {state.loading ? (
        <LoadingBlock />
      ) : (
        !state.error &&
        (state.items.length === 0 ? (
          <p className="rounded-[10px] border border-line bg-white p-5 text-muted">No testimonials {filter ? `with status "${PUBLICATION_LABELS[filter]}"` : "yet"}. Add what a happy customer said.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2" data-testid="testimonial-list">
            {state.items.map((t) => (
              <li key={t._id} className="flex flex-col gap-2 rounded-[10px] border border-line bg-white p-4">
                <div className="flex items-start gap-3">
                  {t.photo?.url ? <img src={t.photo.url} alt="" className="size-11 shrink-0 rounded-full object-cover" /> : <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-chip-gray font-bold text-ink-soft" aria-hidden="true">{t.customerName.charAt(0)}</span>}
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-semibold">{t.customerName}</p>
                    {t.locationNote && <p className="break-words text-[13px] text-muted">{t.locationNote}</p>}
                  </div>
                  <Badge tone={PUBLICATION_TONES[t.publicationStatus]}>{PUBLICATION_LABELS[t.publicationStatus]}</Badge>
                </div>
                <blockquote className="break-words text-ink-soft">“{t.text}”</blockquote>
                <p className="text-[13px] text-muted">
                  {t.rating ? `${t.rating} of 5 stars · ` : ""}Order {t.displayOrder}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={() => setEditing(t)} aria-label={`Edit testimonial by ${t.customerName}`}>
                    Edit
                  </Button>
                  <Button variant="danger" onClick={() => setDeleting(t)} aria-label={`Delete testimonial by ${t.customerName}`}>
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ))
      )}

      <Modal open={editing !== undefined} title={editing ? "Edit testimonial" : "Add testimonial"} onClose={() => setEditing(undefined)}>
        {editing !== undefined && <TestimonialForm key={editing?._id ?? "new"} testimonial={editing} onDone={done} />}
      </Modal>
      <ConfirmDialog
        open={!!deleting}
        title="Delete testimonial?"
        message={`The testimonial by ${deleting?.customerName ?? ""} will be removed for good. To only hide it, set it to Archived instead.`}
        confirmLabel="Delete"
        danger
        loading={delState.loading}
        error={delState.error}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
