import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import useAuth from "../../hooks/useAuth.js";
import { getErrorMessage } from "../../services/api.js";
import { emailField } from "../../utils/validation.js";
import { dashboardPath } from "../../utils/roles.js";
import Logo from "../../components/ui/Logo.jsx";
import usePageMeta from "../../hooks/usePageMeta.js";
import TextField from "../../components/ui/TextField.jsx";
import PasswordField from "../../components/ui/PasswordField.jsx";
import Button from "../../components/ui/Button.jsx";
import Alert from "../../components/ui/Alert.jsx";
import FullPageSpinner from "../../components/ui/FullPageSpinner.jsx";

const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, "Password is required"),
  rememberMe: z.boolean(),
});

const CheckIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#C9A45C" strokeWidth="2.2" aria-hidden="true" className="shrink-0">
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

// Design: docs/design/design-code/StaffLogin.dc.html
export default function StaffLoginPage() {
  const { user, loading, login } = useAuth();
  usePageMeta("Staff login");
  const location = useLocation();
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", rememberMe: true },
  });

  if (loading) return <FullPageSpinner />;

  // Logged in (already, or just now) → go to the page they first asked for if it belongs
  // to their role (e.g. /admin/users), otherwise to their dashboard. This one redirect
  // handles both cases: after login() saves the user, this page re-renders and lands here.
  if (user) {
    const home = dashboardPath(user.role);
    const from = location.state?.from;
    return <Navigate to={from && from.startsWith(home) ? from : home} replace />;
  }

  const onSubmit = async (values) => {
    setServerError("");
    try {
      await login(values);
    } catch (error) {
      setServerError(getErrorMessage(error));
    }
  };

  return (
    <div className="flex min-h-screen flex-wrap bg-canvas">
      {/* Left: dark green brand panel */}
      <div className="flex min-w-0 flex-[1_1_480px] flex-col justify-between gap-10 bg-primary-dark px-6 py-10 text-side-text sm:px-14 sm:py-12">
        <Logo dark />
        <div className="max-w-[440px]">
          <p className="mb-3.5 text-[13px] font-semibold uppercase tracking-[0.08em] text-brass">Agency staff portal</p>
          <p className="font-heading text-3xl font-bold leading-[1.15] tracking-[-0.01em] text-white sm:text-[38px]">
            Listings, leads and visits in one place.
          </p>
          <ul className="mt-7 flex flex-col gap-3.5">
            <li className="flex gap-3">
              <CheckIcon />
              Admins manage the whole agency
            </li>
            <li className="flex gap-3">
              <CheckIcon />
              Agents see only their assigned work
            </li>
            <li className="flex gap-3">
              <CheckIcon />
              Customer inquiries arrive here automatically
            </li>
          </ul>
        </div>
        <p className="text-[13px] text-[#8FAEA1]">© {new Date().getFullYear()} EstatePro</p>
      </div>

      {/* Right: login form */}
      <div className="flex flex-[1_1_480px] items-center justify-center px-4 py-12 sm:px-8">
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="flex w-full max-w-[400px] flex-col gap-[18px] rounded-xl border border-line bg-white p-6 sm:p-9"
        >
          <div>
            <h1 className="text-[28px] font-bold">Staff login</h1>
            <p className="mt-1.5 text-sm text-muted">For agency Admins and Agents only.</p>
          </div>

          <Alert>{serverError}</Alert>

          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@agency.pk"
            error={errors.email?.message}
            {...register("email")}
          />
          <PasswordField
            label="Password"
            autoComplete="current-password"
            error={errors.password?.message}
            {...register("password")}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-ink-soft">
              <input type="checkbox" className="size-[18px] accent-primary" {...register("rememberMe")} />
              Keep me signed in
            </label>
            <span className="text-muted">Forgot? Ask your Admin</span>
          </div>

          <Button type="submit" loading={isSubmitting} className="min-h-[50px] text-[15px]">
            {isSubmitting ? "Logging in…" : "Log in"}
          </Button>

          <p className="mt-1 text-center text-[13px] text-muted">
            Not staff?{" "}
            <Link to="/" className="font-semibold text-primary">
              Go to the website
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
