import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { announcement } from "@/content/awards";
import { profile } from "@/content/profile";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { GridLines } from "@/components/ui/GridLines";
import { ArrowRight } from "@/components/ui/Icons";
import { HeroStatus } from "@/components/status/HeroStatus";
import { PetBed } from "@/components/pets/PetBed";
import { liveDemos } from "@/lib/status";

/** Staggered CSS intro; runs on load without waiting for JavaScript. */
const intro = (step: number) => ({ "--intro": step }) as CSSProperties;

/**
 * The brand as the title, with the latest result's photo filling the last
 * column: on desktop it runs from the header to the award strip and off the
 * right edge, starting on the strip's last divider. On desktop the hero and
 * the strip fill the first screen together, so sizes there follow its height.
 * On phones the text fills the first screen and the photo peeks in below it,
 * which also keeps the text, not the photo, as the largest first paint.
 */
export function Hero() {
  const chars = [...profile.brand];
  // The pet sleeps on the D (or the last letter, if the brand changes).
  const bedAt = chars.includes("D") ? chars.indexOf("D") : chars.length - 1;

  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate overflow-hidden border-b border-line"
    >
      <GridLines />
      <Container className="grid content-center items-center py-14 max-md:min-h-[calc(100svh-11.5rem)] md:py-20 lg:min-h-[calc(100svh-15rem)] lg:py-[min(3rem,3.5svh)]">
        <div className="flex flex-col gap-6 md:gap-7 lg:max-w-[calc(62.5%-2rem)] lg:gap-[min(1.75rem,3svh)] xl:max-w-[calc(75%-3rem)]">
          <p className="hero-intro caption text-faint" style={intro(0)}>
            {profile.education.degree} · {profile.education.school}
          </p>
          <h1
            id="hero-title"
            aria-label={`${profile.brand}, ${profile.name}`}
            className="mt-[0.12em] font-display text-[clamp(5.25rem,min(24vw,28svh),13rem)] leading-[0.85] font-semibold tracking-[-0.05em] lg:text-[clamp(5.25rem,min(20vw,26svh),16rem)]"
          >
            <span className="relative inline-flex">
              <span
                aria-hidden="true"
                className="-mb-[0.16em] inline-flex overflow-hidden pr-[0.12em] pb-[0.16em]"
              >
                {chars.map((ch, i) => (
                  <span
                    key={i}
                    className="hero-char inline-block whitespace-pre"
                    style={{ "--i": i } as CSSProperties}
                  >
                    {ch}
                  </span>
                ))}
                <span
                  data-pet-switch
                  title="Switch pet"
                  className="hero-char inline-block cursor-pointer text-accent"
                  style={{ "--i": chars.length } as CSSProperties}
                >
                  .
                </span>
              </span>
              {/* An invisible copy of the title, laid out exactly like it, so the
                sleeping pet can sit on the D without the intro mask clipping it. */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex pr-[0.12em] pb-[0.16em] text-transparent select-none"
              >
                {chars.map((ch, i) => (
                  <span
                    key={i}
                    className={
                      i === bedAt
                        ? "relative inline-block"
                        : "inline-block whitespace-pre"
                    }
                  >
                    {ch}
                    {i === bedAt ? <PetBed /> : null}
                  </span>
                ))}
              </span>
            </span>
          </h1>
          <p
            className="hero-intro max-w-[52ch] text-lg text-muted md:text-xl md:leading-relaxed"
            style={intro(1)}
          >
            {profile.intro}
          </p>
          <div className="hero-intro" style={intro(2)}>
            <HeroStatus count={liveDemos.length} />
          </div>
          <div
            className="hero-intro mt-2 flex flex-wrap gap-3"
            style={intro(3)}
          >
            <span className="inline-flex">
              <ButtonLink href="/projects" size="lg">
                View projects <ArrowRight />
              </ButtonLink>
            </span>
            <ButtonLink href="/resume" variant="secondary" size="lg">
              Resume
            </ButtonLink>
          </div>
        </div>
      </Container>
      <figure className="group relative overflow-hidden max-lg:aspect-square max-lg:max-h-[70svh] max-lg:w-full lg:absolute lg:inset-y-0 lg:right-0 lg:left-[calc(62.5%-0.5rem)] xl:left-[calc(50%+17.5rem)]">
        <Image
          src={announcement.photo.src}
          alt={announcement.photo.alt}
          fill
          sizes="(min-width: 1280px) 40vw, (min-width: 1024px) 38vw, 100vw"
          preload
          fetchPriority="high"
          className="object-cover object-[42%_50%]"
        />
        {/* Always the dark theme: the caption sits on the photo. */}
        <figcaption
          data-theme="dark"
          className="absolute inset-x-0 bottom-0 bg-linear-to-t from-bg via-bg/75 to-transparent px-4 pt-24 pb-5 md:px-8 lg:px-6"
        >
          <Link
            href={announcement.href}
            className="flex min-h-11 items-end gap-3 text-fg after:absolute after:inset-0 after:content-['']"
          >
            <span className="flex min-w-0 flex-col gap-1">
              <span className="caption font-semibold text-accent">
                {announcement.label}
              </span>
              <span className="font-display text-lg leading-snug font-semibold text-balance">
                {announcement.text}
              </span>
            </span>
            <ArrowRight className="mb-1 ml-auto shrink-0 transition-transform group-hover:translate-x-1 motion-reduce:transition-none" />
          </Link>
        </figcaption>
      </figure>
    </section>
  );
}
