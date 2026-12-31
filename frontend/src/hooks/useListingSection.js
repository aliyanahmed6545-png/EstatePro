import { useLocation } from "react-router";
import useAuth from "./useAuth.js";

// Properties and plots share the same pages and API (one collection).
// The address decides which "section" we are in:
//   /admin/properties/...  → buildings     /admin/plots/...  → plots
export default function useListingSection() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const isPlotSection = /^\/(admin|agent)\/plots(\/|$)/.test(pathname);
  const rolePath = user.role === "admin" ? "/admin" : "/agent";
  return {
    isPlotSection,
    basePath: `${rolePath}/${isPlotSection ? "plots" : "properties"}`,
    noun: isPlotSection ? "plot" : "property",
  };
}
