import Link from "next/link";
import { profile } from "@/content/profile";
import { sections } from "@/lib/site";
import { ButtonLink } from "@/components/ui/Button";
import { Menu } from "@/components/ui/Icons";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { BriefSwitch } from "@/components/layout/BriefSwitch";
import { HomeLink } from "@/components/layout/HomeLink";
import { PaletteButton } from "@/components/palette/PaletteButton";

// The mobile menu is a <details> element so it works without JavaScript.
export function Header() {
  return (
    <header
      data-site-header
      className="sticky top-0 z-40 border-b border-line bg-bg/95 backdrop-blur-md transition-transform duration-200 motion-reduce:transition-none print:hidden [[data-scrolled]_&]:-translate-y-1.5"
    >
      <nav
        aria-label="Primary"
        className="mx-auto flex w-full max-w-7xl items-center gap-2 px-4 py-3 md:px-8 lg:gap-6 xl:px-20"
      >
        {/* Scrolls back to the top on the home page, goes home elsewhere. */}
        <HomeLink className="mr-auto inline-flex min-h-11 items-center font-display text-[0.9375rem] font-semibold tracking-tight whitespace-nowrap text-fg max-[374px]:text-sm sm:text-base">
          {profile.name}
        </HomeLink>

        <ul className="hidden items-center gap-6 lg:flex">
          {sections.map((s) => (
            <li key={s.id}>
              <a
                href={`/#${s.id}`}
                data-nav-link={s.id}
                className="inline-flex min-h-11 items-center border-b border-transparent text-sm text-muted hover:text-fg aria-[current=location]:border-fg aria-[current=location]:text-fg"
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="-mr-3 flex items-center sm:mr-0">
          <BriefSwitch />
          <PaletteButton />
          <ThemeToggle />
          <ButtonLink
            href="/resume"
            variant="secondary"
            className="ml-3 max-sm:hidden"
          >
            Resume
          </ButtonLink>
          <details className="group relative sm:ml-1 lg:hidden">
            <summary
              aria-label="Menu"
              className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full text-fg hover:bg-fg/8 [&::-webkit-details-marker]:hidden"
            >
              <Menu width={18} height={18} />
            </summary>
            <ul className="absolute top-full right-0 mt-2 flex w-56 flex-col rounded-lg border border-line bg-surface p-2 shadow-2xl shadow-black/30">
              {sections.map((s) => (
                <li key={s.id}>
                  <a
                    href={`/#${s.id}`}
                    className="flex min-h-11 items-center rounded-md px-3 text-[0.9375rem] text-fg hover:bg-surface-2"
                  >
                    {s.label}
                  </a>
                </li>
              ))}
              <li>
                <Link
                  href="/resume"
                  className="flex min-h-11 items-center rounded-md px-3 text-[0.9375rem] text-fg hover:bg-surface-2"
                >
                  Resume
                </Link>
              </li>
            </ul>
          </details>
        </div>
      </nav>
    </header>
  );
}
