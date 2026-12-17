import { useEffect, useRef, useState } from "react";

import { Hint } from "@/components/hint";
import { PixelSelect, type PixelSelectOption } from "@/components/pixel-select";
import { gameCountLabel } from "@/lib/season-view";
import { cn } from "@/lib/utils";

type SeasonBarProps = {
  /** The season the page shows, or `all` for All time. */
  seasonId: string;
  /** The pod's seasons, newest first, with All time last. */
  options: readonly PixelSelectOption[];
  onChange: (value: string) => void;
  /** The games the figures cover, or null before the first ones arrive. */
  gameCount: number | null;
  /** True while a newly chosen season is being read. The old figures stand until it answers. */
  changing?: boolean;
};

/**
 * The season switch on a line under the pod's name. It sits in the flow while
 * the band is on screen and holds to the top of the window once the band has
 * scrolled past, on a flat cabinet ground with a rule under it, until the
 * visitor scrolls back up. The page reserves its height, so a pressed section
 * heading lands below it rather than under it.
 *
 * The bar's height stays the same while a season changes: the count keeps the
 * last figure with an amber mark while the new one is read, so the boards below
 * never jump.
 */
export function SeasonBar({ seasonId, options, onChange, gameCount, changing = false }: SeasonBarProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);

  // The height is kept on the root so a scroll to a section heading stops below
  // the bar, and so the outline pill knows the room the bar takes at the top.
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const root = document.documentElement;
    const measure = () => {
      root.style.setProperty("--season-bar-height", `${Math.round(node.getBoundingClientRect().height)}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--season-bar-height");
    };
  }, []);

  // The bar is stuck once its own top edge reaches the window's top.
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    let frame = 0;
    const check = () => {
      frame = 0;
      const next = node.getBoundingClientRect().top <= 0;
      setStuck((current) => (current === next ? current : next));
    };
    const schedule = () => {
      if (frame === 0) frame = window.requestAnimationFrame(check);
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame !== 0) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div
      ref={ref}
      data-sticky-season-bar=""
      className={cn(
        "sticky top-0 z-20 border-b-2",
        stuck ? "border-border bg-background" : "border-transparent",
      )}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-start gap-x-3 gap-y-2 py-2 pl-4 pr-13 md:justify-end md:pl-6 md:pr-13 min-[1240px]:pr-6">
        <span className="flex items-center gap-1.5">
          <label htmlFor="season" className="text-[15px] text-ink-soft">
            Season
          </label>
          <Hint label="How the seasons run">
            Seasons run January&ndash;April, May&ndash;August and September&ndash;December.
          </Hint>
        </span>
        <PixelSelect
          id="season"
          value={seasonId}
          onChange={onChange}
          ariaLabel="Season"
          className="w-52"
          options={options}
        />
        <p className="text-[15px] text-ink-soft">
          {changing ? (
            <span
              aria-hidden="true"
              className="mr-1.5 inline-block size-2 bg-amber motion-safe:animate-blink"
            />
          ) : null}
          {gameCount === null ? null : `${gameCountLabel(gameCount)} played`}
        </p>
        <span role="status" className="sr-only">
          {changing ? "Reading the season" : ""}
        </span>
      </div>
    </div>
  );
}
