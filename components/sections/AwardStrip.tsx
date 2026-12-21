import { awardStrip } from "@/content/awards";
import { Container } from "@/components/ui/Container";

/** The four results in big numbers; each links to its project's log row. */
export function AwardStrip() {
  return (
    <section aria-label="Awards" className="border-b border-line">
      <Container>
        <ul data-reveal-group className="grid grid-cols-2 lg:grid-cols-4">
          {awardStrip.map((award) => (
            <li
              key={award.event}
              className="group relative flex flex-col gap-1 border-line py-6 max-lg:odd:border-r max-lg:odd:pr-4 max-lg:even:pl-4 sm:py-7 lg:px-6 lg:not-last:border-r lg:first:pl-0 lg:last:pr-0 max-lg:[&:nth-child(-n+2)]:border-b"
            >
              <span className="mb-1 font-display text-[2.5rem] leading-none font-semibold tracking-tight text-accent tabular-nums sm:text-stat">
                <span className="sr-only">
                  {award.rank}
                  {award.value}
                  {award.of ? ` of ${award.of} teams` : ""}
                </span>
                <span aria-hidden="true">
                  {award.rank}
                  <span data-odometer={award.value}>{award.value}</span>
                  {award.of ? (
                    <span className="ml-1.5 text-xl font-semibold tracking-normal text-muted sm:text-2xl">
                      /&thinsp;
                      <span data-odometer={award.of}>{award.of}</span>
                    </span>
                  ) : null}
                </span>
              </span>
              <a
                href={`#log-${award.project}`}
                className="font-semibold underline decoration-transparent underline-offset-4 transition-colors group-hover:decoration-fg after:absolute after:inset-0 after:content-['']"
              >
                {award.label}
              </a>
              <span className="caption text-faint">{award.event}</span>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
