import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import api from "../services/api.js";

// The agency's public settings for the whole app: name, logo, phone, WhatsApp, email, address,
// social links, SEO. Loaded ONCE from GET /api/public/settings (no login needed), so the website,
// the login page and the dashboard all use the same values. Changing them in Settings needs no code change.
export const BrandContext = createContext(null);

const FALLBACK = {
  agencyName: "EstatePro",
  constructionBrandName: "",
  description: "",
  logoUrl: null,
  email: null,
  phone: null,
  whatsappNumber: null,
  address: null,
  city: null,
  socialLinks: {},
  seoTitle: "",
  seoDescription: "",
};

const PUBLIC_KEYS = Object.keys(FALLBACK);

export function BrandProvider({ children }) {
  const [brand, setBrand] = useState(FALLBACK);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api
      .get("/public/settings", { signal: controller.signal })
      .then(({ data }) => {
        setBrand({ ...FALLBACK, ...data.settings, agencyName: data.settings.agencyName || FALLBACK.agencyName });
        setLoaded(true);
      })
      .catch((e) => e.name !== "CanceledError" && setLoaded(true)); // keep the fallback; pages still work
    return () => controller.abort();
  }, []);

  // Called by the Settings page after saving (admin settings have the same field names; logo → logoUrl)
  const updateBrand = useCallback((settings) => {
    setBrand((prev) => {
      const next = { ...prev };
      for (const key of PUBLIC_KEYS) if (key in settings) next[key] = settings[key] ?? FALLBACK[key];
      next.agencyName = settings.agencyName || prev.agencyName;
      next.logoUrl = settings.logo?.url ?? null;
      return next;
    });
  }, []);

  const value = useMemo(() => ({ ...brand, loaded, updateBrand }), [brand, loaded, updateBrand]);
  return <BrandContext.Provider value={value}>{children}</BrandContext.Provider>;
}
