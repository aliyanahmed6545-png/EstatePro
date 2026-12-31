import { useEffect, useId, useMemo, useState } from "react";
import { z } from "zod";
import TextField from "../ui/TextField.jsx";
import useBrand from "../../hooks/useBrand.js";
import { normalizePhone } from "../../utils/phone.js";

// Module 1 — pieces shared by the public forms (Sell your property, Construction consultation).

// Customer fields, the same rules as the backend (name 2+, a Pakistani phone, optional email, consent)
export const customerSchema = {
  customerName: z.string().trim().min(2, "Please enter your name").max(100),
  phone: z.string().trim().refine((v) => normalizePhone(v) !== null, "Enter a valid phone number, e.g. 0300 1234567"),
  email: z.string().trim().max(254).refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email"),
  consentGiven: z.literal(true, { error: "Please tick this box so we can contact you" }),
  website: z.string(), // honeypot
};
export const customerDefaults = { customerName: "", phone: "", email: "", consentGiven: false, website: "" };

// "7,500,000" or "75 lakh"-free plain numbers → 7500000; "" → undefined
export const optionalNumber = (label, { int = false } = {}) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d+(\.\d+)?$/.test(v.replace(/,/g, "")), `${label} must be a number`)
    .refine((v) => !int || v === "" || /^\d+$/.test(v.replace(/,/g, "")), `${label} must be a whole number`);
export const toNumber = (v) => (v && v.trim() !== "" ? Number(v.replace(/,/g, "")) : undefined);

export function CustomerFields({ register, errors }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <TextField label="Your name" autoComplete="name" error={errors.customerName?.message} {...register("customerName")} />
      <TextField label="Phone number" type="tel" autoComplete="tel" placeholder="0300 1234567" error={errors.phone?.message} {...register("phone")} />
      <TextField label="Email (optional)" type="email" autoComplete="email" className="sm:col-span-2" error={errors.email?.message} {...register("email")} />
    </div>
  );
}

export function ConsentAndHoneypot({ register, errors }) {
  const { agencyName } = useBrand();
  const id = useId();
  return (
    <>
      <div className="hidden" aria-hidden="true">
        <label htmlFor={`${id}-website`}>Website</label>
        <input id={`${id}-website`} tabIndex={-1} autoComplete="off" {...register("website")} />
      </div>
      <label className="flex min-h-11 cursor-pointer items-start gap-2.5 text-[14px] text-ink-soft">
        <input type="checkbox" className="mt-1 size-[18px] shrink-0 accent-primary" aria-invalid={errors.consentGiven ? true : undefined} {...register("consentGiven")} />
        <span>
          I agree that {agencyName} may contact me about this request. See our{" "}
          <a href="/privacy" target="_blank" rel="noreferrer" className="font-semibold">
            privacy policy
          </a>
          .
        </span>
      </label>
      {errors.consentGiven && <p className="-mt-2 text-[13px] text-error">{errors.consentGiven.message}</p>}
    </>
  );
}

// Choose up to `max` photos (JPG/PNG/WebP, 5 MB each), with small previews and Remove buttons
export function PhotoPicker({ files, onChange, max, error }) {
  const id = useId();
  const [problem, setProblem] = useState("");
  const previews = useMemo(() => files.map((f) => ({ file: f, url: URL.createObjectURL(f) })), [files]);
  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews]);

  const add = (e) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    const ok = picked.filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type) && f.size <= 5 * 1024 * 1024);
    setProblem(ok.length < picked.length ? "Only JPG, PNG or WebP photos up to 5 MB each." : picked.length + files.length > max ? `At most ${max} photos.` : "");
    onChange([...files, ...ok].slice(0, max));
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] font-medium text-ink-soft">Photos (optional, up to {max})</span>
      <div className="flex flex-wrap gap-3">
        {previews.map((p, i) => (
          <div key={p.url} className="relative">
            <img src={p.url} alt={`Selected photo ${i + 1}`} className="size-24 rounded-md border border-line object-cover" />
            <button
              type="button"
              onClick={() => onChange(files.filter((_, j) => j !== i))}
              className="absolute -right-2 -top-2 inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-line bg-white text-[15px] font-bold shadow"
              aria-label={`Remove photo ${i + 1}`}
            >
              ×
            </button>
          </div>
        ))}
        {files.length < max && (
          <label htmlFor={id} className="flex size-24 cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-btn-line bg-canvas text-center text-[13px] font-semibold text-ink-soft hover:border-primary">
            + Add photo
            <input id={id} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={add} />
          </label>
        )}
      </div>
      {(problem || error) && <p className="text-[13px] text-error">{problem || error}</p>}
    </div>
  );
}

// A text input with suggestions from the agency's location list (the customer can still type anything)
export function SuggestField({ label, options, error, ...props }) {
  const id = useId();
  return (
    <>
      <TextField label={label} list={`${id}-list`} autoComplete="off" error={error} {...props} />
      <datalist id={`${id}-list`}>
        {options.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
    </>
  );
}

export function SentMessage({ title, text, testId = "form-sent" }) {
  return (
    <div role="status" className="rounded-[10px] bg-success-bg p-6 text-success" data-testid={testId}>
      <p className="text-[18px] font-semibold">{title}</p>
      <p className="mt-1">{text}</p>
    </div>
  );
}
