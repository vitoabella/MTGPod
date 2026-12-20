import type { ReactNode } from "react";

import { PixelTooltip } from "@/components/pixel-tooltip";
import { cn } from "@/lib/utils";

type HintProps = {
  /** The accessible name of the card, such as "Who can see the games". */
  label: string;
  /** What the card says. */
  content: ReactNode;
  /** The words the card explains. They open it: hovering, focusing or tapping them shows the card. */
  children: ReactNode;
  /** The classes of the words themselves, when they must keep a color of their own. */
  className?: string;
  /** The card's own classes, such as where it hangs from a trigger at the window's edge. */
  cardClassName?: string;
};

/**
 * A sentence kept off the page. The words it explains are its trigger: they
 * carry a dotted underline, and hovering, focusing or tapping them opens the
 * card that says the rest. Nothing else is drawn beside them, so a figure
 * keeps its own shape and a heading stays a heading.
 */
export function Hint({ label, content, children, className, cardClassName }: HintProps) {
  return (
    <PixelTooltip label={label} content={content} cardClassName={cardClassName}>
      <button
        type="button"
        className={cn(
          "cursor-help text-left underline decoration-dotted decoration-ink-faint underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
          className,
        )}
      >
        {children}
      </button>
    </PixelTooltip>
  );
}
