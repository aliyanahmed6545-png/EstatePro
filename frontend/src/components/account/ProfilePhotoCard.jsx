import { useRef, useState } from "react";
import useAuth from "../../hooks/useAuth.js";
import { uploadMyPhoto, removeMyPhoto } from "../../services/authService.js";
import { getErrorMessage } from "../../services/api.js";
import Button from "../ui/Button.jsx";
import Alert from "../ui/Alert.jsx";
import AgentAvatar from "../agents/AgentAvatar.jsx";

// My profile → Photo (every user). Agents' photos also appear on their public website profile.
export default function ProfilePhotoCard() {
  const { user, setUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ tone: "success", text: "" });
  const fileRef = useRef(null);

  const run = async (action) => {
    setBusy(true);
    setMessage({ text: "" });
    try {
      const updated = await action();
      setUser(updated); // the sidebar shows the new photo at once
      setMessage({ tone: "success", text: updated.avatar?.url ? "Photo updated." : "Photo removed." });
    } catch (error) {
      setMessage({ tone: "error", text: getErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  const pick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      return setMessage({ tone: "error", text: "The photo must be JPG, PNG or WebP." });
    }
    if (file.size > 5 * 1024 * 1024) return setMessage({ tone: "error", text: "The photo must be at most 5 MB." });
    run(() => uploadMyPhoto(file));
  };

  return (
    <section className="rounded-[10px] border border-line bg-white p-5 sm:p-6 xl:col-span-2" aria-labelledby="photo-title">
      <h2 id="photo-title" className="text-[17px] font-semibold">
        Photo
      </h2>
      <p className="mt-0.5 text-[13px] text-muted">
        JPG, PNG or WebP, up to 5 MB.{user.role === "agent" && " It is also shown on your public profile on the website."}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <AgentAvatar user={user} size="lg" />
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pick} data-testid="my-photo-input" />
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" loading={busy} onClick={() => fileRef.current?.click()}>
            {user.avatar?.url ? "Change photo" : "Add photo"}
          </Button>
          {user.avatar?.url && (
            <Button variant="link" className="!text-error" disabled={busy} onClick={() => run(removeMyPhoto)}>
              Remove photo
            </Button>
          )}
        </div>
      </div>
      <Alert tone={message.tone} className="mt-4">
        {message.text}
      </Alert>
    </section>
  );
}
