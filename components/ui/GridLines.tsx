import { Container } from "./Container";

/**
 * Faint lines between the page's columns, drawn inside the page container so
 * they line up with the content. The outer edges have no line. The parent needs `relative isolate`.
 */
export function GridLines() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10"
    >
      <Container className="h-full">
        <div className="h-full bg-grid [clip-path:inset(0_1px_0_0)]" />
      </Container>
    </div>
  );
}
