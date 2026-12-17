import type { ReactNode } from "react";

import { PixelTooltip } from "@/components/pixel-tooltip";

type HintProps = {
  /** The accessible name of the question the card answers, such as "Who can see the games". */
  label: string;
  /** What the card says. */
  children: ReactNode;
  className?: string;
  /** The card's own classes, such as where it hangs from a trigger at the window's edge. */
  cardClassName?: string;
};

/**
 * A small square question mark beside a figure or a tag. Hovering, focusing or
 * tapping it opens the card that explains what it sits beside, so the page
 * itself can stay short.
 */
export function Hint({ label, children, className, cardClassName }: HintProps) {
  return (
    <PixelTooltip label={label} content={children} className={className} cardClassName={cardClassName}>
      <button
        type="button"
        aria-label={label}
        className="relative inline-flex size-5 shrink-0 cursor-help items-center justify-center self-center border border-ink-soft/70 align-middle text-[13px] font-bold leading-none text-ink-soft before:absolute before:-inset-2 hover:border-foreground hover:text-foreground focus-visible:border-foreground"
      >
        <span aria-hidden="true">?</span>
      </button>
    </PixelTooltip>
  );
}
