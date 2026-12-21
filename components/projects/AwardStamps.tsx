import type { Project } from "@/content/schema";

/**
 * A project's awards as stamps, grouped under the event that gave them so
 * each event is named once. The motion engine presses them in on the home
 * page (data-stamps, data-stamp).
 */
export function AwardStamps({ project }: { project: Project }) {
  const events = [...new Set(project.awards.map((a) => a.event))];

  return (
    <div data-stamps className="flex flex-col gap-4">
      {events.map((event) => (
        <div key={event} className="flex flex-col gap-2">
          <p className="text-sm text-muted">{event}</p>
          <ul
            aria-label={`Awards at ${event}`}
            className="flex flex-wrap gap-2"
          >
            {project.awards
              .filter((a) => a.event === event)
              .map(({ title }) => (
                <li
                  key={title}
                  data-stamp
                  className="rounded-md border border-accent/60 px-2.5 py-1 text-sm font-semibold text-accent"
                >
                  {title}
                </li>
              ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
