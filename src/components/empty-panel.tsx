import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type EmptyPanelProps = {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
};

/**
 * A designed empty state: the cabinet still shows its rules, and one clear next
 * step sits under a short explanation. It sits inside a board as a window on
 * the cabinet black.
 */
export function EmptyPanel({ title, children, action, className }: EmptyPanelProps) {
  return (
    <div className={cn("border-2 border-border bg-background p-5", className)}>
      <h3 className="font-display text-2xl leading-none md:text-3xl">{title}</h3>
      {children ? <div className="mt-2 max-w-prose space-y-2 text-[15px] text-ink-soft">{children}</div> : null}
      {action ? <div className="mt-4 flex flex-wrap items-center gap-3">{action}</div> : null}
    </div>
  );
}
