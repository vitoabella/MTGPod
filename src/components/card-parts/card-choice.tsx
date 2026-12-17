import type { ReactNode } from "react";

import { ACCENT_BORDER, ACCENT_TEXT } from "@/lib/pod-skin";
import { cn } from "@/lib/utils";

type CardChoiceProps = {
  /** True while this is the value the card holds. */
  pressed: boolean;
  onClick: () => void;
  /** The choice's name, read by the button and printed under its picture. */
  label: string;
  children: ReactNode;
  className?: string;
};

/**
 * One choice inside a part of the player card: a square thumbnail with its
 * name under it. The chosen one takes the accent's frame, the way a chosen
 * option does everywhere on the cabinet.
 */
export function CardChoice({ pressed, onClick, label, children, className }: CardChoiceProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "border-2 border-border bg-card p-1.5 text-center align-top transition-colors hover:border-foreground focus-visible:border-foreground",
        pressed && ACCENT_BORDER,
        className,
      )}
    >
      {children}
      <span className={cn("mt-1 block text-[13px] font-bold uppercase leading-tight tracking-[0.06em]", pressed ? ACCENT_TEXT : "text-ink-soft")}>
        {label}
      </span>
    </button>
  );
}
