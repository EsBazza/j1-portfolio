import { z } from "zod";
import { photos } from "./photos";
import { projectSchema, type Project, type ProjectTag } from "./schema";

// Sources: the build plan's Projects table, the resume, each project's source
// code and live site, and Juno. MapaTunAI, evalUAtion, Reel To You and Astraeya
// were checked against their code on 2026-12-21. `role` is what Juno said (2026-11-24 and 2026-12-21).
// logMonth orders the build log: each repository's creation month from the
// GitHub API (read 2026-11-13), or for UACAP the month of its defense.
export const projects: Project[] = z
  .array(projectSchema)
  .parse([
    {
      slug: "proctor-ai",
      logMonth: "2026-10",
      photos: [
        photos.raiteHackathon,
        photos.raiteTrophy,
        photos.raiteWork,
        photos.raiteTeamWork,
        photos.raiteChampionStage,
      ],
      title: "Proctor.AI",
      aka: "PatunAI",
      tagline:
        "AI exam platform where every student gets a different but equivalent exam.",
      summary:
        "An AI exam platform where every student gets a different but equivalent exam, built from the teacher's notes. AI vision reviews webcam clips of suspected cheating, a second strike locks the exam, and exams post to Google Classroom.",
      awards: [
        { title: "Hackathon Winner", event: "RAITE 2026", year: 2026 },
        {
          title: "Best Technical Implementation",
          event: "RAITE 2026",
          year: 2026,
        },
        { title: "Best User Experience", event: "RAITE 2026", year: 2026 },
        {
          title: "Regional Top 20",
          event: "Philippine Startup Challenge XI",
          year: 2026,
        },
      ],
      stack: [
        "Next.js",
        "Prisma",
        "PostgreSQL (Supabase)",
        "NextAuth",
        "Gemini",
        "Google Classroom API",
      ],
      tags: ["ai", "fullstack", "winner"],
      featured: true,
      order: 1,
      team: true,
      role: "Lead developer in a team effort: I planned the system architecture and chose the tech stack, then built most of the features, working closely with my teammates throughout.",
      repo: "https://github.com/EsBazza/Proctor.AI",
      live: "https://proctor-ai-sigma.vercel.app",
      cover: {
        src: "/projects/proctor-ai/landing.webp",
        alt: 'Proctor.AI landing page: "Smarter Assessments. Stronger Integrity." with a Get Started button',
        width: 1440,
        height: 900,
      },
      year: 2026,
    },
    {
      slug: "mapatunai",
      logMonth: "2026-10",
      photos: [photos.canYouHackIt],
      title: "MapaTunAI",
      tagline:
        "Mapping what's real: public works records checked against the ground.",
      summary:
        "A civic transparency map of more than 269,000 public works contracts. Each project's government record sits beside satellite photos from before and after the work and reports from people nearby, with warning signs marked and AI that explains the record in plain language.",
      awards: [
        {
          title: "Top 3",
          event: "Can You HackIT: The IBPAP Challenge",
          year: 2026,
        },
      ],
      stack: [
        "Next.js",
        "Prisma",
        "PostgreSQL (Neon)",
        "Mapbox GL",
        "Gemini",
        "Esri Wayback",
      ],
      tags: ["ai", "fullstack", "winner"],
      featured: true,
      order: 2,
      team: true,
      role: "Lead developer in a team effort: I planned the system architecture and chose the tech stack, then built most of the features, working closely with my teammates throughout.",
      repo: "https://github.com/EsBazza/MapaTunAI",
      live: "https://mapatunai.vercel.app",
      cover: {
        src: "/projects/mapatunai/home.webp",
        alt: "MapaTunAI home page: Mapping what's real, with 269,343 public works contracts and an Open the map button",
        width: 1440,
        height: 900,
      },
      screenshots: [
        {
          src: "/projects/mapatunai/national-map.webp",
          alt: "The national map: public works projects across the Philippines grouped into clusters, with search, region and warning-sign filters",
          width: 1440,
          height: 900,
        },
        {
          src: "/projects/mapatunai/contractor-list.webp",
          alt: "The contractor list, ranked by money won, with project counts, average work done and cancelled contracts",
          width: 1440,
          height: 900,
        },
      ],
      year: 2026,
    },
    {
      slug: "heritech",
      logMonth: "2026-08",
      title: "HeriTech",
      tagline: "Festival waste, traced into heritage craft.",
      summary:
        "A circular marketplace that routes festival leftovers to local artisans. Each finished craft gets a QR-verifiable Impact Pass in a digital wallet, and AI classifies materials from a photo.",
      awards: [
        {
          title: "1st Runner-Up, Planet Protectors Challenge",
          event: "EDUtech Asia 2026, Singapore",
          year: 2026,
        },
      ],
      stack: [
        "Next.js",
        "Firebase",
        "Gemini",
        "Google Maps",
        "Google Wallet",
        "Cloud Translation",
        "Vitest",
      ],
      tags: ["ai", "fullstack", "winner"],
      featured: true,
      order: 3,
      team: true,
      role: "Lead developer in a team effort: I planned the system architecture and chose the tech stack, then built most of the features, working closely with my teammates throughout.",
      repo: "https://github.com/EsBazza/HeriTech-WebApp",
      live: "https://heritech-demo.vercel.app",
      cover: {
        src: "/projects/heritech/cover.webp",
        alt: "HeriTech home page: leftover strips assemble into a lit lantern above an artisan's workshop",
        width: 1440,
        height: 756,
      },
      screenshots: [
        {
          src: "/projects/heritech/shop.webp",
          alt: "The shop: a grid of crafts, each with its festival, origin and kilograms diverted",
          width: 1440,
          height: 1240,
        },
        {
          src: "/projects/heritech/product.webp",
          alt: "Product page with a before and after slider of the collected material and the finished piece, a preview of its Verified Impact Pass, and how much goes to the maker",
          width: 1440,
          height: 1060,
        },
        {
          src: "/projects/heritech/verify.webp",
          alt: "Public record of an Impact Pass: the collected material beside the finished piece, the pass code, and the amounts paid to the maker and the local government",
          width: 1440,
          height: 1100,
        },
        {
          src: "/projects/heritech/impact.webp",
          alt: "Impact page: kilograms diverted, money paid to artisans and local governments, and a breakdown by festival",
          width: 1440,
          height: 1000,
        },
      ],
      photos: [
        // Lead photo, then ordered so the masonry columns end level.
        photos.edutechCeremony,
        photos.edutechStage,
        photos.edutechTrophy,
        photos.edutechSign,
        photos.edutechSpeakers,
        photos.edutechBooth,
        photos.edutechMarinaBay,
        photos.edutechBoothMentor,
      ],
      ogPhoto: "/og/heritech.jpg",
      year: 2026,
    },
    {
      slug: "evaluation",
      logMonth: "2026-07",
      title: "evalUAtion",
      tagline:
        "Anonymous faculty evaluations for the University of the Assumption.",
      summary:
        "A university evaluation portal with UA sign-in and four access tiers. Answers are stored apart from who submitted them, admin actions go to an encrypted audit log, and AI turns written feedback into summaries.",
      stack: [
        "Next.js",
        "Prisma",
        "PostgreSQL (Neon)",
        "NextAuth",
        "DeepSeek",
        "Gemini",
      ],
      tags: ["ai", "fullstack"],
      featured: true,
      order: 4,
      team: true,
      role: "Lead developer in a team effort: I planned the system architecture and chose the tech stack, then built most of the features, working closely with my teammates throughout.",
      repo: "https://github.com/EsBazza/evalUAtion",
      live: "https://eval-ua-te.vercel.app",
      cover: {
        src: "/projects/evaluation/cover.webp",
        alt: "evalUAte sign-in page: University of the Assumption branding and Sign in with Google",
        width: 1440,
        height: 900,
      },
      year: 2026,
    },
    {
      slug: "astraeya",
      logMonth: "2026-11",
      title: "Astraeya",
      tagline: "Watch how real space photos were taken, replayed in 3D.",
      summary:
        "A 3D replay of how real space photos were taken. Pick a picture from DSCOVR, Hubble or James Webb, see where the spacecraft was and what it was pointing at, then land on the real photo. It also tracks Hubble live and has a sky quiz.",
      stack: [
        "Three.js",
        "JavaScript",
        "Vite",
        "GSAP",
        "satellite.js",
        "Vercel",
      ],
      tags: ["frontend"],
      featured: true,
      order: 5,
      team: false,
      role: "Main developer. This is my personal project.",
      repo: "https://github.com/EsBazza/Astraea",
      live: "https://project-astraeya.vercel.app",
      cover: {
        src: "/projects/astraeya/cover.webp",
        alt: "Astraeya mid-replay: a 3D Hubble Space Telescope above Earth, turning toward the Pillars of Creation, beside a gallery of Hubble pictures",
        width: 1440,
        height: 900,
      },
      screenshots: [
        {
          src: "/projects/astraeya/start.webp",
          alt: "The start screen: Earth lit as it is right now, beside a day of DSCOVR photos",
          width: 1440,
          height: 900,
        },
        {
          src: "/projects/astraeya/reveal.webp",
          alt: "The end of a replay: the Pillars of Creation placed on the sky, with the time, instrument and picture credit (NASA, ESA/Hubble and the Hubble Heritage Team)",
          width: 1440,
          height: 900,
        },
      ],
      year: 2026,
    },
    {
      slug: "raite-registration",
      logMonth: "2026-06",
      photos: [photos.raiteRegistration],
      title: "RAITE 2026 Registration Platform",
      tagline: "Registration site for PSITE Region III's RAITE 2026.",
      summary:
        "A registration platform for RAITE 2026's 12 competitions: coaches register teams through a four-step flow or a bulk CSV upload, track approvals, and submit entries of up to 1.2 GB.",
      stack: ["Next.js", "Supabase", "Prisma", "Clerk", "Upstash Redis"],
      tags: ["fullstack"],
      featured: false,
      order: 6,
      team: true,
      role: "Main developer in a group project, working together with my teammates.",
      repo: "https://github.com/AaronPublic/Raite_Website",
      // Screenshot from Juno, 2026-11-10.
      cover: {
        src: "/projects/raite-registration/cover.webp",
        alt: "RAITE 2026 registration home page: the CTRL + NEXT theme and an event countdown over a photo of participants, with Get Started, General Guidelines and Event Programme buttons",
        width: 1280,
        height: 653,
      },
      year: 2026,
    },
    {
      slug: "uacap",
      // Juno, 2026-11-13: the capstone and its paper were defended on 10 Nov 2026.
      logMonth: "2026-11",
      context: "Capstone defended 10 November 2026",
      year: 2026,
      title: "UACAP",
      tagline: "Unified Access to Clinic Administration Portal.",
      summary:
        "Capstone project: a PhilHealth-integrated clinic EMR (electronic medical record) system.",
      stack: [],
      tags: ["fullstack"],
      featured: false,
      order: 7,
      team: true,
      role: "Main developer in a group project: our BSIT capstone, working together with my teammates.",
      photos: [photos.uacapDefense],
      // Screenshot from Juno, 2026-11-10.
      cover: {
        src: "/projects/uacap/cover.webp",
        alt: "UACAP sign-in page for the University of the Assumption Medical & Dental Clinic: a Register, Screen, Consult, Report workflow beside the clinic staff sign-in form",
        width: 1721,
        height: 1010,
      },
    },
    {
      slug: "j1-movies",
      logMonth: "2026-08",
      title: "J1 Movies",
      tagline: "Movie and TV discovery site powered by TMDB.",
      summary:
        "A dark cinema-style discovery site for movies, series, anime and K-drama, with filters and instant search. Your watchlist, watch history and resume points stay in your browser with a JSON backup. Titles play through third-party embedded streams, so no video is stored or hosted.",
      stack: ["Next.js", "Tailwind CSS", "TMDB API", "ArtPlayer.js", "hls.js"],
      tags: ["frontend"],
      featured: false,
      order: 8,
      team: false,
      role: "Main developer. This is my personal project.",
      repo: "https://github.com/EsBazza/j1-movies",
      live: "https://j1-movies.vercel.app",
      cover: {
        src: "/projects/j1-movies/cover.webp",
        alt: "J1 Movies home page: a featured movie hero with its rating, genres and synopsis, Play and watchlist buttons, and a strip of upcoming trailers",
        width: 1440,
        height: 900,
      },
      year: 2026,
    },
    {
      slug: "pixelforge-ai",
      logMonth: "2026-05",
      title: "PixelForge AI",
      tagline: "Browser photo editor with AI tools.",
      summary:
        "A browser photo editor where background removal and palette extraction run on your device: one-click background removal, five-color palettes you can copy, and undo, redo and clean exports. The command box and image suggestions send your photo to Google's Gemini API.",
      context: "Built for the IBM Bob Hackathon",
      stack: ["React", "TypeScript", "Vite", "Fabric.js", "Gemini API"],
      tags: ["ai", "frontend"],
      featured: false,
      order: 9,
      team: false,
      role: "Main developer. This is my personal project.",
      repo: "https://github.com/EsBazza/PixelForge",
      live: "https://pixel-forge-flax.vercel.app",
      cover: {
        src: "/projects/pixelforge-ai/cover.webp",
        alt: "PixelForge AI editor: tool panel with Smart Suggestions such as Remove Background and Auto Enhance, with a photo loaded on the canvas",
        width: 1440,
        height: 900,
      },
      year: 2026,
    },
    {
      slug: "reel-to-you",
      logMonth: "2026-06",
      title: "Reel To You",
      tagline: "Say it with a movie line.",
      summary:
        "Pick a movie line and a scene, and address it to someone; they find it by searching their name. No accounts: senders get a private delete link, and anyone named in a letter can hide it.",
      stack: ["Next.js", "PostgreSQL (Neon)", "TMDB", "KLIPY"],
      tags: ["fullstack"],
      featured: false,
      order: 10,
      team: false,
      role: "Main developer. This is my personal project.",
      repo: "https://github.com/EsBazza/reeltoyou",
      live: "https://reeltoyou.vercel.app",
      cover: {
        src: "/projects/reel-to-you/home.webp",
        alt: "Reel To You home page: Say it with a movie line, with a movie search and suggestions such as I love you and Thank you",
        width: 1440,
        height: 900,
      },
      year: 2026,
    },
  ])
  .toSorted((a, b) => a.order - b.order);

export function getProject(slug: string) {
  return projects.find((p) => p.slug === slug);
}

export const tagLabels: Record<ProjectTag, string> = {
  ai: "AI",
  fullstack: "Full-stack",
  frontend: "Frontend",
  winner: "Hackathon winner",
};

/** Filters on /projects, in display order. */
export const projectFilters = [
  { value: "all", label: "All" },
  { value: "ai", label: "AI" },
  { value: "fullstack", label: "Full-stack" },
  { value: "winner", label: "Hackathon winners" },
] as const;

export type ProjectFilter = (typeof projectFilters)[number]["value"];

export function isProjectFilter(value: unknown): value is ProjectFilter {
  return projectFilters.some((f) => f.value === value);
}

/** "01" for project 1. */
export function projectNumber(project: Project) {
  return String(project.order).padStart(2, "0");
}

/** "PROJECT 01 · HACKATHON WINNER · RAITE 2026"-style caption. */
export function projectCaption(project: Project) {
  const number = `Project ${projectNumber(project)}`;
  const award = project.awards[0];
  if (award) return `${number} · ${award.title} · ${award.event}`;
  if (project.context) return `${number} · ${project.context}`;
  return number;
}
