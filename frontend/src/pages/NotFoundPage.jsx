import { Link } from "react-router";
import usePageMeta from "../hooks/usePageMeta.js";

// 404 page. `what` = "listing", "project"… when a detail page's slug does not exist (or is not published).
export default function NotFoundPage({ what }) {
  usePageMeta(what ? `This ${what} is not available` : "Page not found");
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-20 text-center sm:px-8">
      <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-brass-text">Error 404</p>
      <h1 className="mt-3 text-4xl font-bold">{what ? `This ${what} is not available` : "Page not found"}</h1>
      <p className="mt-3 text-ink-soft">
        {what ? `It may have been sold, rented or taken down. Have a look at what is available now.` : "The page you are looking for doesn't exist or has moved."}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          to="/"
          className="inline-flex min-h-12 items-center rounded-md bg-primary px-6 font-semibold text-white no-underline hover:bg-primary-dark hover:text-white hover:no-underline"
        >
          Go to the homepage
        </Link>
        {what && (
          <Link to="/properties?purpose=sale" className="inline-flex min-h-12 items-center rounded-md border border-btn-line bg-white px-6 font-semibold text-ink no-underline hover:no-underline">
            Browse properties
          </Link>
        )}
      </div>
    </div>
  );
}
