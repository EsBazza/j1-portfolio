import Image from "next/image";
import type { ReactNode } from "react";
import { certifications } from "@/content/certifications";
import { experience } from "@/content/experience";
import { photos } from "@/content/photos";
import { profile } from "@/content/profile";
import { ArrowUpRight } from "@/components/ui/Icons";
import { Section, SectionHeading } from "@/components/ui/Section";

/** Certifications under their issuer, in the order the issuers appear. */
const issuers = [...new Set(certifications.map((c) => c.issuer))].map(
  (issuer) => ({
    issuer,
    certs: certifications.filter((c) => c.issuer === issuer),
  }),
);

export function About() {
  const { education } = profile;

  return (
    <Section
      id="about"
      aria-labelledby="about-title"
      className="border-t border-line"
    >
      <div className="grid gap-8 sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-10 lg:grid-cols-4 lg:gap-0">
        <div className="w-44 self-start overflow-hidden rounded-xl border border-line bg-surface-2 pt-4 sm:w-full lg:w-[calc(100%-2rem)]">
          <Image
            src={photos.portrait.src}
            alt={photos.portrait.alt}
            width={photos.portrait.width}
            height={photos.portrait.height}
            sizes="(min-width: 1024px) 256px, (min-width: 640px) 224px, 176px"
            className="h-auto w-full"
          />
        </div>
        <div className="flex flex-col gap-6 lg:col-span-3">
          <SectionHeading id="about-title">
            Student, builder, hackathon regular
          </SectionHeading>
          {profile.about.map((paragraph) => (
            <p
              key={paragraph}
              className="max-w-[60ch] text-lg text-fg/80 md:text-xl md:leading-relaxed"
            >
              {paragraph}
            </p>
          ))}
          <p className="caption text-faint">
            {profile.location} · Speaks {profile.languages.join(", ")}
          </p>
        </div>
      </div>

      <dl
        data-reveal
        className="mt-14 grid gap-y-8 border-t border-line pt-8 sm:grid-cols-2 sm:gap-x-10 lg:mt-20 lg:grid-cols-4 lg:gap-x-0 lg:[&>div]:pr-8"
      >
        <Fact label="Education">
          <dd className="font-semibold">{education.school}</dd>
          <dd className="text-muted">
            {education.degree}, {education.years}
          </dd>
          <dd className="text-muted">{education.location}</dd>
        </Fact>
        <Fact label="Honors">
          {profile.honors.map((h) => (
            <dd key={h.title} className="not-last:mb-2">
              <span className="block font-semibold text-accent">{h.title}</span>
              <span className="text-muted">{h.terms}</span>
            </dd>
          ))}
        </Fact>
        <Fact label="Capstone">
          <dd className="text-muted">{education.capstone}</dd>
        </Fact>
        {experience.map((job) => (
          <Fact key={job.role} label="Experience">
            <dd className="font-semibold">{job.role}</dd>
            <dd className="text-muted">
              {job.org}, {job.duration}
            </dd>
            {job.points.map((point) => (
              <dd key={point} className="text-muted">
                {point}
              </dd>
            ))}
          </Fact>
        ))}
      </dl>

      <div
        data-reveal
        className="mt-10 grid gap-y-6 border-t border-line pt-8 sm:grid-cols-2 sm:gap-x-10 lg:grid-cols-4 lg:gap-x-0"
      >
        <h3 className="caption text-faint sm:max-lg:col-span-2">
          Certifications
        </h3>
        {issuers.map(({ issuer, certs }) => (
          <div key={issuer} className="flex flex-col gap-1.5 lg:pr-8">
            <h4 className="font-semibold">{issuer}</h4>
            <ul className="flex flex-col gap-1.5 text-[0.9375rem] text-muted">
              {certs.map((cert) => (
                <li key={cert.title}>
                  {cert.url ? (
                    <a
                      href={cert.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-fg underline decoration-line-strong underline-offset-4 hover:decoration-fg"
                    >
                      {cert.title}
                      <ArrowUpRight className="shrink-0" />
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  ) : (
                    cert.title
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 text-[0.9375rem]">
      <dt className="mb-2 caption text-faint">{label}</dt>
      {children}
    </div>
  );
}
