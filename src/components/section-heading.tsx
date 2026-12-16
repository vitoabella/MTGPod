import type { ReactNode } from "react";

import { ACCENT_TEXT } from "@/lib/pod-skin";
import { cn } from "@/lib/utils";

const SIZES = {
  h1: "font-display text-4xl leading-none md:text-5xl",
  h2: "font-display text-3xl leading-none md:text-4xl",
  h3: "font-display text-2xl leading-none md:text-3xl",
} as const;

type SectionHeadingProps = {
  id?: string;
  children: ReactNode;
  as?: keyof typeof SIZES;
  /** The type size, when a heading should read a step quieter than its level. Defaults to `as`. */
  size?: keyof typeof SIZES;
  /** Quiet controls that sit at the far right, after the rule. */
  actions?: ReactNode;
  className?: string;
};

/**
 * A section heading with the 2px rule that runs to the right edge, like the
 * head of a score table.
 */
export function SectionHeading({ id, children, as = "h2", size = as, actions, className }: SectionHeadingProps) {
  const Tag = as;
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", className)}>
      <Tag id={id} className={cn(SIZES[size], ACCENT_TEXT, "min-w-0 break-words")}>
        {children}
      </Tag>
      <span aria-hidden="true" className="h-0.5 min-w-7 flex-1 bg-border" />
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
