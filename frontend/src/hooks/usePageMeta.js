import { useEffect } from "react";
import useBrand from "./useBrand.js";

// SEO for a single-page app: set the browser tab title and the <meta name="description"> per page.
//   usePageMeta("5 Marla house in Taxila Gardens", "4 beds, 4 baths…")  →  "5 Marla house in Taxila Gardens · Askri Real Estate"
//   usePageMeta()  →  the agency's SEO title from Settings (home page)
export default function usePageMeta(title, description) {
  const { agencyName, seoTitle, seoDescription } = useBrand();

  useEffect(() => {
    document.title = title ? `${title} · ${agencyName}` : seoTitle || agencyName;
    let tag = document.querySelector('meta[name="description"]');
    if (!tag) {
      tag = document.createElement("meta");
      tag.name = "description";
      document.head.appendChild(tag);
    }
    tag.content = (description || seoDescription || `${agencyName}: houses, plots, shops and project units.`).slice(0, 160);
  }, [title, description, agencyName, seoTitle, seoDescription]);
}
