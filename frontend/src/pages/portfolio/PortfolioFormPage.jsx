import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  getPortfolioItem,
  createPortfolioItem,
  updatePortfolioItem,
  updatePortfolioPublication,
  deletePortfolioItem,
  PORTFOLIO_PHOTO_API,
} from "../../services/portfolioService.js";
import { getErrorMessage } from "../../services/api.js";
import { AREA_UNIT_OPTIONS, PUBLICATION_LABELS, PUBLICATION_TONES } from "../../utils/property.js";
import { CONSTRUCTION_SERVICE_OPTIONS, PHOTO_LABEL_OPTIONS } from "../../utils/lead.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import TextField from "../../components/ui/TextField.jsx";
import SelectField from "../../components/ui/SelectField.jsx";
import TextAreaField from "../../components/ui/TextAreaField.jsx";
import Button from "../../components/ui/Button.jsx";
import Badge from "../../components/ui/Badge.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import FormSection from "../../components/properties/FormSection.jsx";
import PhotoManager from "../../components/properties/PhotoManager.jsx";

const THIS_YEAR = new Date().getFullYear();
const toNumber = (v) => (v === "" || v == null ? null : Number(String(v).replace(/[,\s]/g, "")));

const schema = z.object({
  title: z.string().trim().min(3, "At least 3 characters").max(120),
  serviceType: z.string().min(1, "Choose a service"),
  builtBy: z.string().trim().max(100),
  city: z.string().trim().max(60),
  society: z.string().trim().max(60),
  block: z.string().trim().max(60),
  completionYear: z.preprocess(toNumber, z.number({ error: "Year must be a number" }).int().min(1950, "Too early").max(THIS_YEAR + 1, "Can't be in the future").nullable()),
  sizeValue: z.preprocess(toNumber, z.number({ error: "Size must be a number" }).positive("Size must be more than 0").max(1_000_000).nullable()),
  sizeUnit: z.string(),
  description: z.string().trim().max(5000),
});

const toFormValues = (it) => ({
  title: it?.title ?? "",
  serviceType: it?.serviceType ?? "complete_house",
  builtBy: it?.builtBy ?? "",
  city: it?.location?.city ?? "",
  society: it?.location?.society ?? "",
  block: it?.location?.block ?? "",
  completionYear: it?.completionYear ?? "",
  sizeValue: it?.plotSize?.value ?? "",
  sizeUnit: it?.plotSize?.unit ?? "marla",
  description: it?.description ?? "",
});

const toPayload = (v) => ({
  title: v.title,
  serviceType: v.serviceType,
  builtBy: v.builtBy,
  location: { city: v.city, society: v.society, block: v.block },
  completionYear: v.completionYear,
  plotSize: v.sizeValue ? { value: v.sizeValue, unit: v.sizeUnit } : null,
  description: v.description,
});

// /admin/portfolio/new and /admin/portfolio/:id (Admin)
export default function PortfolioFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();
  const [item, setItem] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [pendingFiles, setPendingFiles] = useState([]);
  const [serverError, setServerError] = useState("");
  const [notice, setNotice] = useState(location.state?.notice ?? "");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState("");
  const [confirm, setConfirm] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: toFormValues(null) });

  useEffect(() => setNotice(location.state?.notice ?? ""), [location.key, location.state]);

  useEffect(() => {
    if (!isEdit) return;
    const c = new AbortController();
    getPortfolioItem(id, { signal: c.signal })
      .then((it) => {
        setItem(it);
        reset(toFormValues(it));
      })
      .catch((e) => e.name !== "CanceledError" && setLoadError(e.response?.status === 404 ? "notfound" : getErrorMessage(e)));
    return () => c.abort();
  }, [id, isEdit, reset]);

  const showServerError = (error) => {
    const details = error.response?.data?.details ?? [];
    let placed = false;
    for (const { field, message } of details) {
      const name = { "plotSize.value": "sizeValue", "location.city": "city" }[field] ?? field;
      if (["title", "serviceType", "builtBy", "completionYear", "sizeValue", "description", "city"].includes(name)) {
        setError(name, { type: "server", message });
        placed = true;
      }
    }
    const reasons = details.map((d) => d.message).join("; ");
    setServerError(placed ? "Please fix the highlighted fields." : reasons ? `${getErrorMessage(error)}: ${reasons}.` : getErrorMessage(error));
  };

  const onSubmit = async (values) => {
    setServerError("");
    try {
      if (!isEdit) {
        const saved = await createPortfolioItem(toPayload(values));
        let msg = `${saved.title} was saved as a draft.`;
        if (pendingFiles.length) {
          try {
            for (let i = 0; i < pendingFiles.length; i += 10) await PORTFOLIO_PHOTO_API.upload(saved._id, pendingFiles.slice(i, i + 10));
            msg += " Now mark the photos “Before” or “After”, then publish.";
          } catch (error) {
            msg += ` Some photos were not uploaded: ${getErrorMessage(error)}`;
          }
        } else msg += " Add photos, then publish.";
        navigate(`/admin/portfolio/${saved._id}`, { replace: true, state: { notice: msg } });
        return;
      }
      const saved = await updatePortfolioItem(id, toPayload(values));
      setItem(saved);
      reset(toFormValues(saved));
      setNotice("Changes saved.");
    } catch (error) {
      showServerError(error);
    }
  };

  const publication = async (changes, message) => {
    setBusy(changes.publicationStatus ?? "featured");
    setActionError("");
    setNotice("");
    try {
      setItem(await updatePortfolioPublication(id, changes));
      setNotice(message);
      setConfirm("");
    } catch (error) {
      const reasons = error.response?.data?.details?.map((d) => d.message).join("; ");
      setActionError(reasons ? `${getErrorMessage(error)}: ${reasons}.` : getErrorMessage(error));
      setConfirm("");
    } finally {
      setBusy("");
    }
  };

  const remove = async () => {
    setBusy("delete");
    try {
      const r = await deletePortfolioItem(id);
      navigate("/admin/portfolio", { replace: true, state: { notice: `${r.message}.` } });
    } catch (error) {
      setActionError(getErrorMessage(error));
      setConfirm("");
      setBusy("");
    }
  };

  if (loadError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert>{loadError === "notfound" ? "This portfolio item doesn't exist." : loadError}</Alert>
        <Link to="/admin/portfolio" className="font-semibold text-primary">
          Back to portfolio
        </Link>
      </div>
    );
  }
  if (isEdit && !item) {
    return (
      <p className="flex items-center gap-2 text-muted" role="status">
        <Spinner size={18} /> Loading…
      </p>
    );
  }

  const err = (name) => errors[name]?.message;
  const status = item?.publicationStatus;

  return (
    <>
      <PageHeader
        title={isEdit ? item.title : "Add portfolio work"}
        subtitle={isEdit ? `Built by ${item.builtBy}` : "A finished house or building, shown on the Construction Services page."}
        actions={
          <Link to="/admin/portfolio" className="inline-flex min-h-11 items-center font-semibold text-primary">
            {isEdit ? "All portfolio" : "Cancel"}
          </Link>
        }
      />
      <Alert tone="success" className="mb-4">
        {notice}
      </Alert>
      <Alert className="mb-4">{actionError}</Alert>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex min-w-0 flex-col gap-5">
          <Alert>{serverError}</Alert>
          <FormSection title="The work">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField className="sm:col-span-2" label="Title" placeholder="10 Marla house, DHA Phase 2" error={err("title")} {...register("title")} />
              <SelectField label="Service" options={CONSTRUCTION_SERVICE_OPTIONS} error={err("serviceType")} {...register("serviceType")} />
              <TextField label="Built by" placeholder="Leave empty for the agency's name" hint="Your construction team, or a partner builder." error={err("builtBy")} {...register("builtBy")} />
              <TextField label="Completion year (optional)" inputMode="numeric" placeholder={String(THIS_YEAR)} error={err("completionYear")} {...register("completionYear")} />
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <TextField label="Plot size (optional)" inputMode="decimal" error={err("sizeValue")} {...register("sizeValue")} />
                <SelectField label="Unit" options={AREA_UNIT_OPTIONS} {...register("sizeUnit")} />
              </div>
            </div>
          </FormSection>
          <FormSection title="Place" description="Free text: finished work can be in any city.">
            <div className="grid gap-4 sm:grid-cols-3">
              <TextField label="City" error={err("city")} {...register("city")} />
              <TextField label="Society / area" {...register("society")} />
              <TextField label="Block" {...register("block")} />
            </div>
          </FormSection>
          <FormSection title="Description">
            <TextAreaField label="What was done" rows={5} hint="At least 20 characters before publishing." error={err("description")} {...register("description")} />
          </FormSection>
          {!isEdit && (
            <FormSection title="Photos">
              <PhotoManager propertyId={null} pendingFiles={pendingFiles} onPendingChange={setPendingFiles} api={PORTFOLIO_PHOTO_API} max={20} noun="item" labelOptions={PHOTO_LABEL_OPTIONS} />
            </FormSection>
          )}
          <div className="flex flex-wrap justify-end gap-2.5">
            <Button type="submit" loading={isSubmitting}>
              {isEdit ? "Save changes" : "Save draft"}
            </Button>
          </div>
        </form>

        {isEdit && (
          <div className="flex flex-col gap-5">
            <FormSection title="Website">
              <div className="mb-3 flex flex-wrap gap-1.5" data-testid="portfolio-badges">
                <Badge tone={PUBLICATION_TONES[status]}>{PUBLICATION_LABELS[status]}</Badge>
                {item.isFeatured && <Badge tone="purple">Featured</Badge>}
              </div>
              <div className="flex flex-col gap-2">
                {status !== "published" && (
                  <Button loading={busy === "published"} disabled={Boolean(busy)} onClick={() => publication({ publicationStatus: "published" }, "Published on the Construction Services page.")}>
                    {status === "archived" ? "Restore and publish" : "Publish"}
                  </Button>
                )}
                {status === "published" && (
                  <>
                    <Button variant="secondary" loading={busy === "draft"} disabled={Boolean(busy)} onClick={() => publication({ publicationStatus: "draft" }, "Unpublished. It is now a draft.")}>
                      Unpublish (draft)
                    </Button>
                    <Button variant="secondary" loading={busy === "featured"} disabled={Boolean(busy)} onClick={() => publication({ isFeatured: !item.isFeatured }, item.isFeatured ? "No longer featured." : "Featured: shown first.")}>
                      {item.isFeatured ? "Remove from featured" : "Feature"}
                    </Button>
                  </>
                )}
                {status !== "archived" && (
                  <Button variant="danger" disabled={Boolean(busy)} onClick={() => setConfirm("archive")}>
                    Archive
                  </Button>
                )}
                {!item.publishedAt && (
                  <Button variant="danger" disabled={Boolean(busy)} onClick={() => setConfirm("delete")}>
                    Delete
                  </Button>
                )}
                <p className="text-[13px] text-muted">Publishing needs a photo and a description of at least 20 characters.</p>
              </div>
            </FormSection>
          </div>
        )}
      </div>

      {isEdit && (
        <div className="mt-5">
          <FormSection title="Photos" description="Changes are saved immediately.">
            <PhotoManager
              propertyId={id}
              images={item.images}
              onImagesChange={(images) => setItem((cur) => ({ ...cur, images }))}
              isPublished={status === "published"}
              api={PORTFOLIO_PHOTO_API}
              max={20}
              noun="item"
              labelOptions={PHOTO_LABEL_OPTIONS}
            />
          </FormSection>
        </div>
      )}

      <ConfirmDialog
        open={confirm === "archive"}
        title="Archive this work?"
        message="It is hidden from the website and kept in the records. You can publish it again later."
        confirmLabel="Archive"
        danger
        loading={busy === "archived"}
        onConfirm={() => publication({ publicationStatus: "archived" }, "Archived. It is hidden from the website.")}
        onClose={() => !busy && setConfirm("")}
      />
      <ConfirmDialog
        open={confirm === "delete"}
        title="Delete this work?"
        message="The item and its photos are deleted for good. Only possible because it was never published."
        confirmLabel="Delete permanently"
        danger
        loading={busy === "delete"}
        onConfirm={remove}
        onClose={() => !busy && setConfirm("")}
      />
    </>
  );
}
