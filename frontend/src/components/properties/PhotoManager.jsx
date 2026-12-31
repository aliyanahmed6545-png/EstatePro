import { useEffect, useMemo, useRef, useState } from "react";
import { uploadImages, setCoverImage, removeImage } from "../../services/propertyService.js";
import { getErrorMessage } from "../../services/api.js";
import { MAX_IMAGES, thumbnailUrl } from "../../utils/property.js";

// Property photo endpoints (default). Module 9 passes its own for projects and units.
const PROPERTY_PHOTO_API = { upload: uploadImages, setCover: setCoverImage, remove: removeImage };
import Button from "../ui/Button.jsx";
import Alert from "../ui/Alert.jsx";
import ConfirmDialog from "../ui/ConfirmDialog.jsx";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_MB = 5;
const PER_UPLOAD = 10; // the server accepts at most 10 files per request

// Quick checks in the browser (the server checks again; these only give faster feedback)
const checkFiles = (files, room, max) => {
  if (files.length > room) return `You can add ${room} more photo${room === 1 ? "" : "s"} (maximum ${max}).`;
  const wrongType = files.find((f) => !ALLOWED_TYPES.includes(f.type));
  if (wrongType) return `${wrongType.name}: only JPG, PNG or WebP photos are allowed.`;
  const tooBig = files.find((f) => f.size > MAX_MB * 1024 * 1024);
  if (tooBig) return `${tooBig.name} is larger than ${MAX_MB} MB.`;
  return "";
};

function PhotoTile({ src, alt, isCover, children, extra }) {
  return (
    <li className="overflow-hidden rounded-lg border border-line bg-white">
      <div className="relative aspect-[4/3] bg-photo">
        <img src={src} alt={alt} className="size-full object-cover" />
        {isCover && (
          <span className="absolute left-2 top-2 rounded bg-primary px-2 py-0.5 text-[11px] font-semibold text-white">Cover</span>
        )}
      </div>
      {extra}
      <div className="flex flex-wrap justify-between gap-1 px-1.5 py-1">{children}</div>
    </li>
  );
}

// Two modes:
//  - property exists (propertyId set): changes are saved to the server immediately
//  - new property: photos wait in `pendingFiles` and are uploaded right after the first save
export default function PhotoManager({
  propertyId,
  images = [],
  onImagesChange,
  isPublished = false,
  pendingFiles = [],
  onPendingChange,
  api: photoApi = PROPERTY_PHOTO_API,
  max = MAX_IMAGES,
  noun = "property",
  labelOptions = null, // e.g. [{ value: "before", label: "Before" }, …] — needs api.setLabel
}) {
  const inputRef = useRef(null);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(null); // null = not uploading, else 0–100
  const [busyId, setBusyId] = useState(null);
  const [removeTarget, setRemoveTarget] = useState(null);

  const isNew = !propertyId;
  const count = isNew ? pendingFiles.length : images.length;
  const room = max - count;

  // Preview links for photos that are not uploaded yet (freed again when no longer needed)
  const previews = useMemo(() => pendingFiles.map((file) => URL.createObjectURL(file)), [pendingFiles]);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  const handleFiles = async (event) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = ""; // allow choosing the same file again later
    if (files.length === 0) return;

    const problem = checkFiles(files, room, max);
    if (problem) return setError(problem);
    setError("");

    if (isNew) return onPendingChange([...pendingFiles, ...files]);

    setProgress(0);
    try {
      let latest = images;
      for (let i = 0; i < files.length; i += PER_UPLOAD) {
        latest = await photoApi.upload(propertyId, files.slice(i, i + PER_UPLOAD), { onProgress: setProgress });
      }
      onImagesChange(latest);
    } catch (err) {
      setError(getErrorMessage(err, "Photo upload failed. Please try again."));
    } finally {
      setProgress(null);
    }
  };

  const makeCover = async (image) => {
    setBusyId(image._id);
    setError("");
    try {
      onImagesChange(await photoApi.setCover(propertyId, image._id));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const confirmRemove = async () => {
    setBusyId(removeTarget._id);
    setError("");
    try {
      onImagesChange(await photoApi.remove(propertyId, removeTarget._id));
      setRemoveTarget(null);
    } catch (err) {
      setError(getErrorMessage(err));
      setRemoveTarget(null);
    } finally {
      setBusyId(null);
    }
  };

  // Module 10: optional photo labels (before / after) when the API supports them
  const changeLabel = async (image, label) => {
    setBusyId(image._id);
    setError("");
    try {
      onImagesChange(await photoApi.setLabel(propertyId, image._id, label));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const movePendingToFront = (index) =>
    onPendingChange([pendingFiles[index], ...pendingFiles.filter((_, i) => i !== index)]);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] text-muted">
        JPG, PNG or WebP, up to {MAX_MB} MB each, maximum {max} photos. The cover photo is shown first on the website.
        {isPublished && ` A published ${noun} must keep at least one photo.`}
        {labelOptions && (isNew ? " After saving you can mark each photo “Before” or “After”." : " Mark each photo “Before” or “After” the work.")}
      </p>

      <Alert>{error}</Alert>

      {count > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-label="Photos">
          {isNew
            ? pendingFiles.map((file, index) => (
                <PhotoTile key={`${file.name}-${index}`} src={previews[index]} alt={file.name} isCover={index === 0}>
                  {index !== 0 ? (
                    <Button variant="link" className="text-xs" onClick={() => movePendingToFront(index)}>
                      Make cover
                    </Button>
                  ) : (
                    <span />
                  )}
                  <Button
                    variant="link"
                    className="text-xs !text-error"
                    onClick={() => onPendingChange(pendingFiles.filter((_, i) => i !== index))}
                    aria-label={`Remove ${file.name}`}
                  >
                    Remove
                  </Button>
                </PhotoTile>
              ))
            : images.map((image, index) => (
                <PhotoTile
                  key={image._id}
                  src={thumbnailUrl(image.url, 400)}
                  alt={`Photo ${index + 1}`}
                  isCover={image.isCover}
                  extra={
                    photoApi.setLabel && labelOptions ? (
                      <div className="px-1.5 pt-1.5">
                        <select
                          aria-label={`Label for photo ${index + 1}`}
                          value={image.label ?? "other"}
                          disabled={busyId !== null}
                          onChange={(e) => changeLabel(image, e.target.value)}
                          className="min-h-11 w-full rounded-md border border-field bg-white px-2 text-[13px]"
                        >
                          {labelOptions.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : null
                  }
                >
                  {!image.isCover ? (
                    <Button variant="link" className="text-xs" disabled={busyId !== null} onClick={() => makeCover(image)}>
                      Make cover
                    </Button>
                  ) : (
                    <span />
                  )}
                  <Button
                    variant="link"
                    className="text-xs !text-error"
                    disabled={busyId !== null}
                    onClick={() => setRemoveTarget(image)}
                    aria-label={`Remove photo ${index + 1}`}
                  >
                    Remove
                  </Button>
                </PhotoTile>
              ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept={ALLOWED_TYPES.join(",")}
          multiple
          onChange={handleFiles}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          data-testid="photo-input"
        />
        <Button variant="secondary" onClick={() => inputRef.current?.click()} disabled={room <= 0} loading={progress !== null}>
          {progress !== null ? `Uploading… ${progress}%` : count === 0 ? "Add photos" : "Add more photos"}
        </Button>
        <span className="text-[13px] text-muted">
          {count} of {max}
          {isNew && count > 0 && " · uploaded when you save"}
        </span>
      </div>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title="Remove photo?"
        message="The photo is deleted from the listing and from storage. This cannot be undone."
        confirmLabel="Remove photo"
        danger
        loading={busyId !== null}
        onConfirm={confirmRemove}
        onClose={() => busyId === null && setRemoveTarget(null)}
      />
    </div>
  );
}
