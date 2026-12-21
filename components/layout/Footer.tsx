import { profile } from "@/content/profile";
import { Container } from "@/components/ui/Container";
import { GitHub, LinkedIn, Mail } from "@/components/ui/Icons";

const lastUpdated = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "long",
  day: "numeric",
}).format(new Date(process.env.BUILD_DATE ?? 0));

export function Footer() {
  const socials = [
    { ...profile.links.github, Icon: GitHub },
    { ...profile.links.linkedin, Icon: LinkedIn },
    { label: "Email", href: `mailto:${profile.email}`, Icon: Mail },
  ];

  return (
    <footer className="overflow-hidden border-t border-line print:hidden">
      <Container className="flex flex-wrap items-center justify-between gap-6 py-10">
        <div className="flex flex-col gap-1">
          <p className="font-display text-xl font-semibold">{profile.name}</p>
          <p className="caption text-faint">Last updated {lastUpdated}</p>
        </div>
        <ul className="-mx-3 flex">
          {socials.map(({ label, href, Icon }) => (
            <li key={label}>
              <a
                href={href}
                aria-label={label}
                {...(href.startsWith("http")
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
                className="flex size-11 items-center justify-center rounded-full text-fg hover:bg-fg/8"
              >
                <Icon width={18} height={18} />
              </a>
            </li>
          ))}
        </ul>
      </Container>
      {/* The wordmark spans the container and stands on the page's bottom edge;
          the motion layer reveals it letter by letter. */}
      <Container aria-hidden="true">
        <div className="@container">
          <p
            data-split-chars
            className="h-[0.75em] overflow-hidden font-display text-[40cqi] leading-[0.8] font-semibold tracking-[-0.06em] whitespace-nowrap text-line select-none"
          >
            {/* Letters are drawn as generated content: this is decoration, and
                the name above is the readable text. */}
            {[...profile.brand].map((char, i) => (
              <span
                key={i}
                data-char={char}
                className="inline-block whitespace-pre before:content-[attr(data-char)]"
              />
            ))}
          </p>
        </div>
      </Container>
    </footer>
  );
}
