import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Modal from "../ui/Modal.jsx";
import TextField from "../ui/TextField.jsx";
import PasswordField from "../ui/PasswordField.jsx";
import SelectField from "../ui/SelectField.jsx";
import Button from "../ui/Button.jsx";
import Alert from "../ui/Alert.jsx";
import { createUser, updateUser } from "../../services/userService.js";
import { applyFieldErrors, getErrorMessage } from "../../services/api.js";
import { emailField, nameField, phoneField, newPasswordField, roleField } from "../../utils/validation.js";
import { formatPhone } from "../../utils/phone.js";

const editSchema = z.object({ name: nameField, email: emailField, phone: phoneField, role: roleField });
const createSchema = editSchema.extend({ password: newPasswordField });

const ROLE_OPTIONS = [
  { value: "agent", label: "Agent" },
  { value: "admin", label: "Admin" },
];

const FIELDS = ["name", "email", "phone", "role", "password"];

// Add a new user (user = null) or edit an existing one.
// adminOnly: the Admins page — the role is always "admin" and is not shown.
export default function UserFormModal({ open, user, currentUserId, onClose, onSaved, adminOnly = false }) {
  const isEdit = Boolean(user);
  const isSelf = isEdit && user._id === currentUserId;
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(isEdit ? editSchema : createSchema) });

  // Fill the form each time it opens
  useEffect(() => {
    if (!open) return;
    setServerError("");
    reset(
      isEdit
        ? { name: user.name, email: user.email, phone: formatPhone(user.phone), role: user.role }
        : { name: "", email: "", phone: "", role: adminOnly ? "admin" : "agent", password: "" }
    );
  }, [open, isEdit, user, reset]);

  const onSubmit = async (values) => {
    setServerError("");
    const payload = { ...values, phone: values.phone || null };
    if (isSelf || (adminOnly && isEdit)) delete payload.role; // the backend refuses changes to your own role anyway

    try {
      const saved = isEdit ? await updateUser(user._id, payload) : await createUser(payload);
      onSaved(saved, isEdit);
    } catch (error) {
      if (error.response?.status === 409) {
        setError("email", { type: "server", message: "This email is already used by another user" });
      } else if (!applyFieldErrors(error, setError, FIELDS)) {
        setServerError(getErrorMessage(error));
      }
    }
  };

  return (
    <Modal open={open} title={`${isEdit ? "Edit" : "Add"} ${adminOnly ? "admin" : "user"}`} onClose={onClose}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <Alert>{serverError}</Alert>

        <TextField label="Full name" autoComplete="off" error={errors.name?.message} {...register("name")} />
        <TextField label="Email" type="email" autoComplete="off" error={errors.email?.message} {...register("email")} />
        <TextField
          label="Phone (optional)"
          type="tel"
          placeholder="0300 1234567"
          error={errors.phone?.message}
          {...register("phone")}
        />
        {!adminOnly && (
        <SelectField
          label="Role"
          options={ROLE_OPTIONS}
          disabled={isSelf}
          hint={isSelf ? "You cannot change your own role." : "Agents see only their assigned work."}
          error={errors.role?.message}
          {...register("role")}
        />
        )}
        {!isEdit && (
          <PasswordField
            label="First password"
            autoComplete="new-password"
            hint="At least 8 characters with a letter and a number. Share it with the user privately; they can change it in My profile."
            error={errors.password?.message}
            {...register("password")}
          />
        )}

        <div className="mt-2 flex flex-wrap justify-end gap-2.5">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isEdit ? "Save changes" : adminOnly ? "Add admin" : "Add user"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
