import { Link, useParams, useSearchParams } from "react-router";
import useFetch from "../../hooks/useFetch.js";
import usePageMeta from "../../hooks/usePageMeta.js";
import { Wrap, btn, Breadcrumbs, CardGridSkeleton, DetailSkeleton, ErrorState, EmptyState, Pagination, WhatsAppIcon, PhoneIcon } from "../../components/public/PublicUI.jsx";
import { AgentCard, AgentPhoto, PropertyCard } from "../../components/public/Cards.jsx";
import NotFoundPage from "../NotFoundPage.jsx";
import { listAgents, getAgent } from "../../services/publicService.js";
import { whatsappLink, telLink, displayPhone } from "../../utils/contact.js";

// Module 1 — /agents and /agents/:slug. Only active agents with a public profile are returned by the API.

export function AgentsListPage() {
  const [params] = useSearchParams();
  const page = /^[1-9]\d{0,3}$/.test(params.get("page") ?? "") ? params.get("page") : undefined;
  const { data, loading, error, reload } = useFetch((signal) => listAgents({ page, limit: 12 }, signal), [page]);
  usePageMeta("Our agents", "Meet our property agents: call or WhatsApp the agent who covers your area.");
  return (
    <Wrap className="py-8">
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Agents" }]} />
      <h1 className="text-[28px] font-bold sm:text-[34px]">Our agents</h1>
      <p className="mt-1 text-muted">Local people who know the societies, the prices and the paperwork.</p>
      <div className="mt-8">
        {loading ? (
          <CardGridSkeleton count={4} cols="sm:grid-cols-2 lg:grid-cols-4" />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data.agents.length ? (
          <EmptyState title="Agent profiles are coming soon" text="Call or WhatsApp the office in the meantime." action={<Link to="/contact" className={btn.primary}>Contact us</Link>} />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {data.agents.map((a) => (
                <AgentCard key={a.slug} agent={a} />
              ))}
            </div>
            <Pagination pagination={data.pagination} label="agents" />
          </>
        )}
      </div>
    </Wrap>
  );
}

export function AgentProfilePage() {
  const { slug } = useParams();
  const { data, loading, error, notFound, reload } = useFetch((signal) => getAgent(slug, signal), [slug]);
  if (loading) return <DetailSkeleton />;
  if (notFound) return <NotFoundPage what="agent profile" />;
  if (error)
    return (
      <Wrap className="py-12">
        <ErrorState message={error} onRetry={reload} />
      </Wrap>
    );
  return <Profile agent={data.agent} listings={data.listings ?? []} />;
}

function Profile({ agent: a, listings }) {
  usePageMeta(`${a.name}, ${a.designation || "property agent"}`, a.bio?.slice(0, 160) || `Contact ${a.name} about properties${a.areasCovered?.length ? ` in ${a.areasCovered.join(", ")}` : ""}.`);
  const wa = whatsappLink(a.whatsappNumber, `Hi ${a.name}, I found your profile on our agency website and need help with a property.`);
  const tel = telLink(a.phone || a.whatsappNumber);
  return (
    <Wrap className="py-8">
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Agents", to: "/agents" }, { label: a.name }]} />
      <section className="flex flex-col gap-6 rounded-[10px] border border-line bg-white p-6 sm:flex-row sm:items-start sm:p-8">
        <AgentPhoto agent={a} size={112} />
        <div className="min-w-0 flex-1">
          <h1 className="text-[28px] font-bold sm:text-[34px]">{a.name}</h1>
          <p className="text-muted">{a.designation || "Property agent"}</p>
          {a.bio && <p className="mt-4 max-w-2xl whitespace-pre-line leading-relaxed text-ink-soft">{a.bio}</p>}
          <dl className="mt-4 grid grid-cols-1 gap-2 text-[15px] sm:grid-cols-2">
            {a.areasCovered?.length > 0 && (
              <div>
                <dt className="text-[12px] font-semibold uppercase tracking-[0.05em] text-muted">Areas covered</dt>
                <dd>{a.areasCovered.join(", ")}</dd>
              </div>
            )}
            {a.specialties?.length > 0 && (
              <div>
                <dt className="text-[12px] font-semibold uppercase tracking-[0.05em] text-muted">Specialties</dt>
                <dd>{a.specialties.join(", ")}</dd>
              </div>
            )}
          </dl>
          <div className="mt-6 flex flex-wrap gap-3">
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" className={btn.whatsapp}>
                <WhatsAppIcon /> WhatsApp
              </a>
            )}
            {tel && (
              <a href={tel} className={btn.outline}>
                <PhoneIcon /> Call {displayPhone(a.phone || a.whatsappNumber)}
              </a>
            )}
            {a.email && (
              <a href={`mailto:${a.email}`} className={btn.outline}>
                Email
              </a>
            )}
          </div>
        </div>
      </section>
      <section className="mt-10" aria-labelledby="listings-title">
        <h2 id="listings-title" className="mb-5 text-[24px] font-bold">
          Listings by {a.name.split(" ")[0]}
        </h2>
        {listings.length ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((p) => (
              <PropertyCard key={p.slug} property={p} />
            ))}
          </div>
        ) : (
          <EmptyState title="No listings right now" text="Ask this agent what is coming up." />
        )}
      </section>
    </Wrap>
  );
}
