import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Container } from "./Container";
import { GridLines } from "./GridLines";

/** A page section on the shared vertical rhythm, with optional column lines. */
export function Section({
  grid = false,
  className,
  children,
  ...props
}: ComponentProps<"section"> & { grid?: boolean }) {
  return (
    <section
      className={cn("py-20 md:py-28", grid && "relative isolate", className)}
      {...props}
    >
      {grid ? <GridLines /> : null}
      <Container>{children}</Container>
    </section>
  );
}

/** Display heading with an optional mono eyebrow; pass `id` for aria-labelledby. */
export function SectionHeading({
  id,
  eyebrow,
  children,
  className,
}: {
  id?: string;
  eyebrow?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {eyebrow ? <p className="caption text-faint">{eyebrow}</p> : null}
      <h2
        id={id}
        data-split
        className="font-display text-display font-semibold text-balance"
      >
        {children}
      </h2>
    </div>
  );
}
