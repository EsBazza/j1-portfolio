import type { Project } from "@/content/schema";

/** A project's stack as one quiet line; boxes are kept for awards. */
export function StackTags({ project }: { project: Project }) {
  if (project.stack.length === 0) {
    return <p className="caption text-faint">Stack to be confirmed</p>;
  }
  return (
    <ul aria-label="Stack" className="flex flex-wrap gap-y-1 caption">
      {project.stack.map((item) => (
        <li
          key={item}
          translate="no"
          className="text-muted not-last:after:mx-2 not-last:after:text-line-strong not-last:after:content-['/']"
        >
          {item}
        </li>
      ))}
    </ul>
  );
}
