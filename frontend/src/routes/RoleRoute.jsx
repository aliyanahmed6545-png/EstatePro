import { Navigate, Outlet } from "react-router";
import useAuth from "../hooks/useAuth.js";
import { dashboardPath } from "../utils/roles.js";

// Use inside ProtectedRoute. A user with the wrong role is sent to their own dashboard,
// e.g. an Agent who types /admin/users ends up on /agent.
export default function RoleRoute({ roles }) {
  const { user } = useAuth();

  if (!roles.includes(user.role)) {
    return <Navigate to={dashboardPath(user.role)} replace />;
  }

  return <Outlet />;
}
