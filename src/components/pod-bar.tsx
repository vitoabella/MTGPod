import { useEffect, useRef, useState, type ReactNode } from "react";

import { PixelSelect, type PixelSelectOption } from "@/components/pixel-select";
import { cn } from "@/lib/utils";

type PodBarProps = {
  /** The pod's name: the page's title. */
  name: string;
  /** The pod's rarest trophies as badges, standing beside its name. */
  trophies?: ReactNode;
  /** The season the page shows, or `all` for All time. */
  seasonId: string;
  /** All time first, then the pod's seasons newest first. */
  options: readonly PixelSelectOption[];
  onChange: (value: string) => void;
  /** True while a newly chosen season is being read. The figures on the page stand until it answers. */
  changing?: boolean;
  /** The pod's keys, such as its settings and its invite link, standing at the right of the season switch. */
  actions?: ReactNode;
};

/**
 * The pod's bar: its name with its rarest trophies beside it, the season
 * switch at the right and, for whoever may record, the pod's keys after it.
 * It sits in the flow at the top of the pod band and
 * holds to the top of the window once the band has scrolled past, on a flat
 * cabinet ground with a rule under it, until the visitor scrolls back up. The
 * pod's name and the season on show therefore stay in view the whole way down
 * the page. The page reserves the bar's height, so a pressed section heading
 * lands below it rather than under it.
 *
 * The bar's height stays the same while a season changes: the season field
 * carries a small amber mark while the new one is read, so the boards below
 * never jump.
 */
export function PodBar({ name, trophies, seasonId, options, onChange, changing = false, actions }: PodBarProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);

  // The height is kept on the root so a scroll to a section heading stops below
  // the bar, and so the outline pill knows the room the bar takes at the top.
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const root = document.documentElement;
    const measure = () => {
      root.style.setProperty("--pod-bar-height", `${Math.round(node.getBoundingClientRect().height)}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--pod-bar-height");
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
      data-sticky-pod-bar=""
      className={cn("sticky top-0 z-20 border-b-2", stuck ? "border-border bg-background" : "border-transparent")}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 py-2 pl-4 pr-13 md:gap-x-6 md:pl-6 md:pr-13 min-[1240px]:pr-6">
        <h1 className="min-w-0 font-display text-4xl leading-none break-words lg:text-5xl">{name}</h1>
        {trophies}

        <div className="relative ml-auto flex w-full items-center gap-2 sm:w-auto">
          {/* The mark takes no room of its own, so a season change never moves the bar. */}
          <span
            aria-hidden="true"
            className={cn(
              "absolute -right-1 -top-1 size-2 bg-amber motion-safe:animate-blink",
              !changing && "hidden",
            )}
          />
          {/* On a phone the field gives the keys beside it room, and keeps the rest of the line. */}
          <PixelSelect
            id="season"
            value={seasonId}
            onChange={onChange}
            ariaLabel="Season"
            className="min-w-0 flex-1 sm:w-40 sm:flex-none lg:w-52"
            options={options}
          />
          {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
          <span role="status" className="sr-only">
            {changing ? "Reading the season" : ""}
          </span>
        </div>
      </div>
    </div>
  );
}
