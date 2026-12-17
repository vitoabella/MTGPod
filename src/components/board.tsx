import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type BoardProps = {
  id?: string;
  className?: string;
  children: ReactNode;
};

/**
 * One section of the pod page, set as its own card: a frame in the pod's
 * accent, drawn in pixels the way a Magic card's frame is, and the cabinet
 * panel inside it. The section's name stands in a bar across the top of the
 * frame (a `SectionHeading` with `bar`), and whatever would sit on the panel
 * inside it (a shelf, a cell) drops back to the cabinet black through
 * `--surface`.
 */
export function Board({ id, className, children }: BoardProps) {
  return (
    <div id={id} className={cn("pixel-frame board [--surface:var(--background)]", className)}>
      <div className="board__window">{children}</div>
    </div>
  );
}
