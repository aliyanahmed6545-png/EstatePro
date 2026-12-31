import { Link } from "react-router";
import useBrand from "../../hooks/useBrand.js";
import useFetch from "../../hooks/useFetch.js";
import usePageMeta from "../../hooks/usePageMeta.js";
import { Wrap, btn, Breadcrumbs } from "../../components/public/PublicUI.jsx";
import { AgentCard } from "../../components/public/Cards.jsx";
import ContactActions from "../../components/public/ContactActions.jsx";
import InquiryForm from "../../components/public/InquiryForm.jsx";
import { listAgents } from "../../services/publicService.js";
import { displayPhone, telLink, whatsappLink } from "../../utils/contact.js";

// Module 1 — About, Contact and Privacy policy. Their text uses the agency's details from Settings.

export function AboutPage() {
  const brand = useBrand();
  usePageMeta("About us", brand.description || `About ${brand.agencyName}, a real estate agency${brand.city ? ` in ${brand.city}` : ""}.`);
  const { data } = useFetch((signal) => listAgents({ limit: 4 }, signal), []);
  return (
    <>
      <section className="bg-white">
        <Wrap className="py-12 sm:py-16">
          <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "About" }]} />
          <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-brass-text">About {brand.agencyName}</p>
          <h1 className="mt-3 max-w-3xl text-[32px] font-bold leading-tight sm:text-[44px]">A local agency that answers the phone.</h1>
          <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-ink-soft">
            {brand.description ||
              `${brand.agencyName} helps families and investors buy, sell and rent houses, plots, shops and apartments${brand.city ? ` in and around ${brand.city}` : ""}. We also help owners build on their plots.`}
          </p>
        </Wrap>
      </section>
      <Wrap as="section" className="py-14" aria-labelledby="values-title">
        <h2 id="values-title" className="text-[26px] font-bold sm:text-[32px]">
          How we work
        </h2>
        <ul className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            ["Checked listings", "We visit every property and check the papers before it goes on our website."],
            ["Clear prices", "Prices are shown in PKR, with a reference code you can quote on the phone or WhatsApp."],
            ["One agent, start to finish", "The same agent arranges visits, negotiation and the transfer process."],
          ].map(([t, d]) => (
            <li key={t} className="rounded-[10px] border border-line bg-white p-6">
              <h3 className="text-[17px] font-semibold">{t}</h3>
              <p className="mt-2 leading-relaxed text-muted">{d}</p>
            </li>
          ))}
        </ul>
        {data?.agents?.length > 0 && (
          <div className="mt-14">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <h2 className="text-[26px] font-bold sm:text-[32px]">Our team</h2>
              <Link to="/agents" className="inline-flex min-h-11 items-center font-semibold">
                All agents →
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {data.agents.map((a) => (
                <AgentCard key={a.slug} agent={a} compact />
              ))}
            </div>
          </div>
        )}
        <div className="mt-14 flex flex-col items-start gap-4 rounded-[10px] bg-primary-dark p-6 text-[#D5E1DB] sm:p-8 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[24px] font-bold text-white">Ready to start?</h2>
            <p className="mt-1">Browse listings, or tell us what you are looking for.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/properties?purpose=sale" className={btn.brass}>
              Browse properties
            </Link>
            <Link to="/contact" className={btn.ghostDark}>
              Contact us
            </Link>
          </div>
        </div>
      </Wrap>
    </>
  );
}

export function ContactPage() {
  const brand = useBrand();
  usePageMeta("Contact us", `Call, WhatsApp or send a message to ${brand.agencyName}.${brand.address ? ` Office: ${brand.address}.` : ""}`);
  const tel = telLink(brand.phone);
  const wa = whatsappLink(brand.whatsappNumber);
  return (
    <Wrap className="py-8">
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Contact" }]} />
      <h1 className="text-[30px] font-bold sm:text-[40px]">Contact us</h1>
      <p className="mt-2 max-w-2xl text-ink-soft">Call, WhatsApp, or send a message and an agent will call you back, usually the same day.</p>
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="flex flex-col gap-6">
          <ContactActions whatsappMessage={`Hi ${brand.agencyName}, I have a question.`} />
          <section className="rounded-[10px] border border-line bg-white p-6" aria-labelledby="office-title">
            <h2 id="office-title" className="text-[20px] font-bold">
              Office
            </h2>
            <dl className="mt-4 flex flex-col gap-3">
              {(brand.address || brand.city) && <Row label="Address" value={[brand.address, brand.city].filter(Boolean).join(", ")} />}
              {tel && <Row label="Phone" value={<a href={tel}>{displayPhone(brand.phone)}</a>} />}
              {wa && (
                <Row
                  label="WhatsApp"
                  value={
                    <a href={wa} target="_blank" rel="noreferrer">
                      {displayPhone(brand.whatsappNumber)}
                    </a>
                  }
                />
              )}
              {brand.email && <Row label="Email" value={<a href={`mailto:${brand.email}`} className="break-all">{brand.email}</a>} />}
              <Row label="Hours" value="Monday to Saturday, 10am to 7pm" />
            </dl>
          </section>
        </div>
        <section className="rounded-[10px] border border-line bg-white p-5 sm:p-7" aria-labelledby="message-title">
          <h2 id="message-title" className="text-[22px] font-bold">
            Send us a message
          </h2>
          <p className="mb-5 mt-1 text-muted">Looking for something we have not listed? Tell us your budget and area.</p>
          <InquiryForm target={{}} requireMessage showVisitDate={false} idPrefix="contact" />
        </section>
      </div>
    </Wrap>
  );
}

function Row({ label, value }) {
  return (
    <div className="grid grid-cols-[90px_1fr] gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 font-semibold">{value}</dd>
    </div>
  );
}

export function PrivacyPage() {
  const brand = useBrand();
  usePageMeta("Privacy policy", `How ${brand.agencyName} uses the details you send through this website.`);
  const sections = [
    ["What we collect", "When you send an inquiry, a property listing request or a construction request, we keep your name, phone number, optional email, your message and any photos you upload. We do not ask for an account or a password."],
    ["Why we use it", "Only to answer your request: an agent may call, WhatsApp or email you about the listing, project or service you asked about, and arrange visits. We keep a record of your earlier inquiries so we do not ask the same questions twice."],
    ["Who can see it", `Only ${brand.agencyName} staff: the administrator and the agent assigned to your inquiry. We do not sell or share your details with other companies.`],
    ["WhatsApp and phone calls", "If you contact us through WhatsApp or by phone, that conversation is handled by WhatsApp or your phone provider under their own terms."],
    ["How long we keep it", "We keep inquiries while they are useful for serving you. You can ask us to delete your details at any time."],
    ["Your choices", `To see, correct or delete your details, contact us${brand.email ? ` at ${brand.email}` : ""}${brand.phone ? ` or call ${displayPhone(brand.phone)}` : ""}.`],
  ];
  return (
    <Wrap className="max-w-[820px]! py-8">
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Privacy policy" }]} />
      <h1 className="text-[30px] font-bold sm:text-[40px]">Privacy policy</h1>
      <p className="mt-2 text-muted">How {brand.agencyName} uses the details you send through this website.</p>
      <div className="mt-8 flex flex-col gap-6">
        {sections.map(([t, d]) => (
          <section key={t}>
            <h2 className="text-[20px] font-bold">{t}</h2>
            <p className="mt-2 leading-relaxed text-ink-soft">{d}</p>
          </section>
        ))}
      </div>
    </Wrap>
  );
}
