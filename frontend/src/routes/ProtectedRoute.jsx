import { Navigate, Outlet, useLocation } from "react-router";
import useAuth from "../hooks/useAuth.js";
import FullPageSpinner from "../components/ui/FullPageSpinner.jsx";

// Only logged-in users get past this point. Others go to the login page, which
// remembers where they wanted to go ("from") and sends them there after login.
// This is for user experience only: the backend checks every request anyway.
export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageSpinner />; // still asking /me — don't redirect too early

  if (!user) {
    return <Navigate to="/staff/login" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}
