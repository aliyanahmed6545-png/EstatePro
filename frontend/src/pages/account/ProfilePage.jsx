import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import useAuth from "../../hooks/useAuth.js";
import * as authService from "../../services/authService.js";
import { applyFieldErrors, getErrorMessage } from "../../services/api.js";
import { nameField, phoneField, newPasswordField, emailField } from "../../utils/validation.js";
import { formatPhone } from "../../utils/phone.js";
import { roleLabel } from "../../utils/format.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import TextField from "../../components/ui/TextField.jsx";
import PasswordField from "../../components/ui/PasswordField.jsx";
import Button from "../../components/ui/Button.jsx";
import Alert from "../../components/ui/Alert.jsx";
import MyAgentProfileForm from "../../components/agents/MyAgentProfileForm.jsx";
import ProfilePhotoCard from "../../components/account/ProfilePhotoCard.jsx";

const profileSchema = z.object({ name: nameField, phone: phoneField });

const emailSchema = z.object({
  newEmail: emailField,
  currentPassword: z.string().min(1, "Enter your current password"),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: newPasswordField,
    confirmPassword: z.string().min(1, "Type the new password again"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "The two new passwords don't match",
    path: ["confirmPassword"],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "New password must be different from the current password",
    path: ["newPassword"],
  });

function ProfileForm() {
  const { user, setUser } = useAuth();
  const [message, setMessage] = useState({ tone: "success", text: "" });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user.name, phone: formatPhone(user.phone) },
  });

  const onSubmit = async (values) => {
    setMessage({ text: "" });
    try {
      const updated = await authService.updateMe({ name: values.name, phone: values.phone || null });
      setUser(updated); // the sidebar shows the new name at once
      reset({ name: updated.name, phone: formatPhone(updated.phone) });
      setMessage({ tone: "success", text: "Your profile was saved." });
    } catch (error) {
      if (!applyFieldErrors(error, setError, ["name", "phone"])) {
        setMessage({ tone: "error", text: getErrorMessage(error) });
      }
    }
  };

  return (
    <section className="rounded-[10px] border border-line bg-white p-5 sm:p-6">
      <h2 className="text-[17px] font-semibold">Profile details</h2>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-4 flex flex-col gap-4">
        <Alert tone={message.tone}>{message.text}</Alert>
        <TextField label="Full name" autoComplete="name" error={errors.name?.message} {...register("name")} />
        <TextField
          label="Phone (optional)"
          type="tel"
          autoComplete="tel"
          placeholder="0300 1234567"
          error={errors.phone?.message}
          {...register("phone")}
        />
        <TextField
          label="Email"
          value={user.email}
          disabled
          readOnly
          hint={user.role === "admin" ? "Change it in “Change login email” below." : "Only an Admin can change your email."}
        />
        <TextField label="Role" value={roleLabel(user.role)} disabled readOnly />
        <div>
          <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
            Save profile
          </Button>
        </div>
      </form>
    </section>
  );
}

// Admin only. The email is the login username, so the current password is required.
function EmailForm() {
  const { user, setUser } = useAuth();
  const [message, setMessage] = useState({ tone: "success", text: "" });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(emailSchema),
    defaultValues: { newEmail: "", currentPassword: "" },
  });

  const onSubmit = async (values) => {
    setMessage({ text: "" });
    try {
      const updated = await authService.changeEmail(values);
      setUser(updated); // the profile card and sidebar show the new email at once
      reset();
      setMessage({ tone: "success", text: `Email changed. From now on, log in with ${updated.email}.` });
    } catch (error) {
      if (!applyFieldErrors(error, setError, ["newEmail", "currentPassword"])) {
        setMessage({ tone: "error", text: getErrorMessage(error) });
      }
    }
  };

  return (
    <section className="rounded-[10px] border border-line bg-white p-5 sm:p-6">
      <h2 className="text-[17px] font-semibold">Change login email</h2>
      <p className="mt-1 text-sm text-muted">
        Current email: <span className="break-all font-medium text-ink">{user.email}</span>
      </p>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-4 flex flex-col gap-4">
        <Alert tone={message.tone}>{message.text}</Alert>
        <TextField
          label="New email"
          type="email"
          autoComplete="email"
          error={errors.newEmail?.message}
          {...register("newEmail")}
        />
        <PasswordField
          label="Current password"
          autoComplete="current-password"
          hint="Needed to confirm it's really you."
          error={errors.currentPassword?.message}
          {...register("currentPassword")}
        />
        <div>
          <Button type="submit" loading={isSubmitting}>
            Change email
          </Button>
        </div>
      </form>
    </section>
  );
}

function PasswordForm() {
  const [message, setMessage] = useState({ tone: "success", text: "" });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  const onSubmit = async (values) => {
    setMessage({ text: "" });
    try {
      await authService.changePassword(values);
      reset();
      setMessage({
        tone: "success",
        text: "Password changed. You stay logged in here; other devices were logged out.",
      });
    } catch (error) {
      if (!applyFieldErrors(error, setError, ["currentPassword", "newPassword"])) {
        setMessage({ tone: "error", text: getErrorMessage(error) });
      }
    }
  };

  return (
    <section className="rounded-[10px] border border-line bg-white p-5 sm:p-6">
      <h2 className="text-[17px] font-semibold">Change password</h2>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-4 flex flex-col gap-4">
        <Alert tone={message.tone}>{message.text}</Alert>
        <PasswordField
          label="Current password"
          autoComplete="current-password"
          error={errors.currentPassword?.message}
          {...register("currentPassword")}
        />
        <PasswordField
          label="New password"
          autoComplete="new-password"
          hint="At least 8 characters, with a letter and a number."
          error={errors.newPassword?.message}
          {...register("newPassword")}
        />
        <PasswordField
          label="Confirm new password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />
        <div>
          <Button type="submit" loading={isSubmitting}>
            Change password
          </Button>
        </div>
      </form>
    </section>
  );
}

// My profile — the same page for Admins (/admin/profile) and Agents (/agent/profile)
export default function ProfilePage() {
  const { user } = useAuth();
  return (
    <>
      <PageHeader
        title="My profile"
        subtitle={user.role === "admin" ? "Your photo, contact details, login email and password" : "Your photo, contact details and password"}
      />
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        <ProfilePhotoCard />
        <ProfileForm />
        {user.role === "admin" && <EmailForm />}
        <PasswordForm />
        {/* Module 5: agents also manage their public profile here */}
        {user.role === "agent" && <MyAgentProfileForm />}
      </div>
    </>
  );
}
