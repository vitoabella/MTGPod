import { cn } from "@/lib/utils";

/**
 * A word printed beside a player's name on the standings, in the manner of
 * the level tag: a 2px Row Rule square in Label type, with no fill. It says
 * what the name is to the visitor, such as Creator or You, and it is read
 * as it is printed.
 */
export function NameTag({ children, className }: { children: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-baseline border-2 border-border px-1.5 py-0.5 text-[13px] font-bold uppercase leading-none tracking-[0.08em] text-ink-soft",
        className,
      )}
    >
      {children}
    </span>
  );
}
