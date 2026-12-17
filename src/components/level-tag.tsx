import { cn } from "@/lib/utils";
import type { PlayerProgress } from "@shared/api";

/**
 * The level as a small printed tag: "LV 24", beside a player's name on the
 * standings, in the player previews and on the player's page. A name nobody has
 * claimed carries no level, so the tag draws nothing for it. The title travels
 * with the tag for screen readers, so no sentence is needed on the page.
 */
export function LevelTag({
  progress,
  className,
}: {
  progress: PlayerProgress | null | undefined;
  className?: string;
}) {
  if (!progress) return null;

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-baseline gap-1 border-2 border-border px-1.5 py-0.5 text-[13px] font-bold uppercase leading-none tracking-[0.08em]",
        className,
      )}
    >
      <span className="sr-only">
        Level {progress.level}, {progress.title}
      </span>
      <span aria-hidden="true" className="text-ink-faint">
        LV
      </span>
      {/* The figure is a score, so it wears the scoreboard face: the pixel body face's
          2 closes into an 8 at this size. */}
      <span aria-hidden="true" className="font-display text-[15px] leading-none tracking-normal text-foreground">
        {progress.level}
      </span>
    </span>
  );
}
