import Link from "next/link";
import { projectNumber, tagLabels } from "@/content/projects";
import type { Project } from "@/content/schema";
import { InspectOverlay } from "./InspectOverlay";
import { ProjectCover } from "./ProjectCover";

/** Grid card on /projects; the whole card links to the case study. */
export function ProjectCard({
  project,
  preload = false,
}: {
  project: Project;
  preload?: boolean;
}) {
  const [award, ...moreAwards] = project.awards;

  return (
    // The padding gives the hover outline room; the margin cancels it, so the
    // screenshot still lines up with the page.
    <article
      data-inspect
      className="group relative -m-3 flex flex-col gap-5 rounded-xl p-3"
    >
      <ProjectCover
        project={project}
        sizes="(min-width: 1280px) 544px, (min-width: 768px) 50vw, 100vw"
        preload={preload}
        morph
      />
      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold tracking-tight">
            <Link
              href={`/projects/${project.slug}`}
              className="after:absolute after:inset-0"
            >
              {project.title}
            </Link>
          </h2>
          <span className="caption text-faint">{projectNumber(project)}</span>
        </div>
        <p className="text-muted">{project.tagline}</p>
        {award ? (
          <p className="text-sm text-muted">
            <span className="font-semibold text-accent">{award.title}</span>
            {" · "}
            {award.event}
            {moreAwards.length > 0 ? ` · +${moreAwards.length} more` : null}
          </p>
        ) : null}
        <p className="mt-1 caption text-faint">
          {project.tags
            .filter((t) => t !== "winner")
            .map((t) => tagLabels[t])
            .join(" · ")}
        </p>
      </div>
      <InspectOverlay tag="article" name={project.slug} stack={project.stack} />
    </article>
  );
}
