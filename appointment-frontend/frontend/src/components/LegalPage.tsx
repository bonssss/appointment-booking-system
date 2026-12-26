import type { ReactNode } from "react";

const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

/** How to reach whoever runs this copy of Appointly. */
export function Contact() {
  return CONTACT_EMAIL ? (
    <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-heading underline underline-offset-4">
      {CONTACT_EMAIL}
    </a>
  ) : (
    <>the team that runs this website</>
  );
}

export function LegalPage({
  title,
  updated,
  intro,
  sections,
}: {
  title: string;
  updated: string;
  intro: string;
  sections: { heading: string; body: ReactNode }[];
}) {
  return (
    <article className="landing-card-shadow animate-fade-up mx-auto max-w-3xl rounded-3xl border border-line bg-surface p-7 sm:p-10">
      <h1 className="text-3xl font-semibold text-heading">{title}</h1>
      <p className="mt-2 text-xs text-accent">Last updated {updated}</p>
      <p className="mt-5 leading-relaxed text-body">{intro}</p>
      {sections.map((section) => (
        <section key={section.heading} className="mt-8">
          <h2 className="text-lg font-semibold text-heading">{section.heading}</h2>
          <div className="mt-2 space-y-3 text-sm leading-relaxed text-body [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
            {section.body}
          </div>
        </section>
      ))}
    </article>
  );
}
