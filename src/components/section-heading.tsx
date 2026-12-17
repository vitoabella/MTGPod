import type { ReactNode } from "react";

import { Glyph } from "@/components/pixel-glyph";
import { ACCENT_TEXT } from "@/lib/pod-skin";
import type { GlyphName } from "@/lib/pixel/glyphs";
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
  /**
   * The picture that stands for the section, stamped in one ink at the far
   * right of its name bar, where a card carries its set symbol.
   */
  emblem?: GlyphName;
  /**
   * True sets the heading as a board's name bar: the pod's accent behind it
   * and its ink upon it, across the top of the card. False, the default, is
   * a ruled heading on the panel.
   */
  bar?: boolean;
  className?: string;
};

/**
 * A section heading. On a panel it ends in the 2px rule that runs to the
 * right edge, like the head of a score table. As a board's name bar it is
 * the card's own name, with the section's emblem where a card carries its
 * set symbol.
 */
export function SectionHeading({ id, children, as = "h2", size = as, actions, emblem, bar = false, className }: SectionHeadingProps) {
  const Tag = as;

  if (bar) {
    return (
      <div className={cn("board__bar flex flex-wrap items-center gap-x-4 gap-y-2", className)}>
        <Tag id={id} className={cn(SIZES[size], "min-w-0 break-words")}>
          {children}
        </Tag>
        <span aria-hidden="true" className="h-0.5 min-w-4 flex-1 bg-(--pod-accent-dark)" />
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        {emblem ? (
          // A bar with controls has no room for the stamp on a phone.
          <Glyph name={emblem} stamp="var(--pod-accent-ink)" className={cn("ml-auto self-center", actions && "hidden sm:block")} />
        ) : null}
      </div>
    );
  }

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
