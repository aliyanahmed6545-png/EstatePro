import { useContext } from "react";
import { BrandContext } from "../context/BrandContext.jsx";

// Usage: const { agencyName, logoUrl } = useBrand();
export default function useBrand() {
  const context = useContext(BrandContext);
  if (!context) throw new Error("useBrand must be used inside <BrandProvider>");
  return context;
}
