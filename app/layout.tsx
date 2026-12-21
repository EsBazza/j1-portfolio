import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, JetBrains_Mono } from "next/font/google";
import { profile } from "@/content/profile";
import { projects } from "@/content/projects";
import { siteUrl } from "@/lib/site";
import { THEME_COLORS, themeScript } from "@/lib/theme";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { MotionLayer } from "@/components/motion/MotionLayer";
import "./globals.css";
import { CommandPalette } from "@/components/palette/CommandPalette";
import { paletteItems } from "@/lib/palette";
import { RouteTracker } from "@/components/layout/BackLink";
import { PetLayer } from "@/components/pets/PetLayer";

const display = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
});

// Body and mono fonts never swap mid-view (no layout shift); they are preloaded,
// so in practice they are ready before first paint.
const sans = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
  display: "optional",
});

const mono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  display: "optional",
});

const title = `${profile.shortName} — ${profile.role}`;
const description = `Portfolio of ${profile.name}. ${profile.pitch}`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: title, template: `%s · ${profile.shortName}` },
  description,
  authors: [{ name: profile.name, url: profile.links.github.href }],
  openGraph: {
    type: "website",
    siteName: profile.shortName,
    title,
    description,
    url: "/",
    locale: "en_US",
  },
  twitter: { card: "summary_large_image", title, description },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = {
  themeColor: THEME_COLORS.dark,
};

/** Billboards along the road in the pet's game. */
const gameSigns = [...projects]
  .sort((a, b) => a.order - b.order)
  .map((p) => ({
    title: p.title,
    award: p.awards[0]?.title,
    event: p.awards[0]?.event,
  }));

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${display.variable} ${sans.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="fixed top-3 left-3 z-50 -translate-y-24 rounded-md bg-accent px-4 py-3 caption text-on-accent focus-visible:translate-y-0"
        >
          Skip to content
        </a>
        <div aria-hidden="true" className="scroll-progress print:hidden" />
        <RouteTracker />
        <PetLayer signs={gameSigns} />
        <Header />
        <main id="main" tabIndex={-1} className="flex-1 outline-none">
          {children}
        </main>
        <Footer />
        <MotionLayer />
        <CommandPalette items={paletteItems()} />
      </body>
    </html>
  );
}
