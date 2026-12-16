import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type BoardProps = {
  id?: string;
  className?: string;
  children: ReactNode;
};

/**
 * One section of the pod page, set as its own board: a panel one step lighter
 * than the cabinet face and drawn with a 2px rule, so each section stands
 * apart from the others and from the patterned ground behind them. Inside a
 * board, a surface that would sit on the panel (a shelf, a cell) drops back to
 * the cabinet black through `--surface`.
 */
export function Board({ id, className, children }: BoardProps) {
  return (
    <div id={id} className={cn("border-2 border-border bg-card p-4 [--surface:var(--background)] md:p-6", className)}>
      {children}
    </div>
  );
}
