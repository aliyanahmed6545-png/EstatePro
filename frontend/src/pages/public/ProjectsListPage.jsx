import { useSearchParams } from "react-router";
import useFetch from "../../hooks/useFetch.js";
import usePageMeta from "../../hooks/usePageMeta.js";
import { Wrap, Breadcrumbs, CardGridSkeleton, ErrorState, EmptyState, Pagination, FilterSelect } from "../../components/public/PublicUI.jsx";
import { ProjectCard } from "../../components/public/Cards.jsx";
import { listProjects, getLocations } from "../../services/publicService.js";
import { readFilters, PROJECT_FILTERS, locationLevels } from "../../utils/publicFilters.js";
import { PROJECT_STATUS_OPTIONS, PROJECT_TYPE_OPTIONS } from "../../utils/project.js";

// Module 1 — /projects: published real estate projects, filters in the URL like the listings page
export default function ProjectsListPage() {
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params, PROJECT_FILTERS);
  const key = new URLSearchParams(filters).toString();
  const { data, loading, error, reload } = useFetch((signal) => listProjects({ ...filters, limit: 12 }, signal), [key]);
  const { data: locations } = useFetch((signal) => getLocations(signal), []);
  const levels = locationLevels(locations, filters);
  usePageMeta("Real estate projects", "Housing societies, apartment buildings and commercial plazas: see available shops, offices, flats and plots, with installment plans.");

  const update = (changes) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) (v ? next.set(k, v) : next.delete(k));
    next.delete("page");
    setParams(next);
  };
  const select = (label, value, options, onChange, placeholder) => <FilterSelect label={label} value={value} options={options} onChange={onChange} placeholder={placeholder} />;

  return (
    <Wrap className="py-8">
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Projects" }]} />
      <h1 className="text-[28px] font-bold leading-tight sm:text-[34px]">Real estate projects</h1>
      <p className="mt-1 text-muted">Shops, offices, apartments and plots in new and completed projects.</p>

      <div className="mt-6 grid grid-cols-1 gap-3 rounded-[10px] border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-4" role="search" aria-label="Filter projects">
        {select("City", filters.city, levels.cities, (v) => update({ city: v, society: "" }), "All cities")}
        {select("Society / area", filters.society, levels.societies, (v) => update({ society: v }), "All areas")}
        {select("Project type", filters.projectType, PROJECT_TYPE_OPTIONS, (v) => update({ projectType: v }), "All types")}
        {select("Status", filters.status, PROJECT_STATUS_OPTIONS, (v) => update({ status: v }), "Any status")}
      </div>

      <div className="mt-8">
        {loading ? (
          <CardGridSkeleton count={4} cols="lg:grid-cols-2" />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data.projects.length ? (
          <EmptyState title="No projects found" text={key ? "Try removing a filter." : "New projects will appear here soon."} />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {data.projects.map((p) => (
                <ProjectCard key={p.slug} project={p} />
              ))}
            </div>
            <Pagination pagination={data.pagination} label="projects" />
          </>
        )}
      </div>
    </Wrap>
  );
}
