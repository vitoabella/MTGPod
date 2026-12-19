import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { seasonCountdown, countdownSegments, countdownText, nextSeason } from "@/lib/season-view";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import type { Season } from "@shared/season";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";

type SeasonCountdownProps = {
  season: Season;
  /** The season's name in words when it has a number, such as "Season 3", for the lines that name it. */
  title?: string;
  /** Move the page to the following season once this one has ended. */
  onOpenNextSeason: (seasonId: string) => void;
};

/**
 * The pod band's clock. It ticks in whole cells rather than animating, and with
 * reduced motion it drops the seconds and only checks the clock every half minute.
 */
export function SeasonCountdown({ season, title, onOpenNextSeason }: SeasonCountdownProps) {
  const reducedMotion = useReducedMotion();
  const [now, setNow] = useState(() => new Date());
  const countdown = useMemo(() => seasonCountdown(season, now), [season, now]);
  const following = useMemo(() => nextSeason(season), [season]);
  const named = title ?? season.label;

  useEffect(() => {
    setNow(new Date());
    if (countdown.ended) return;
    const interval = window.setInterval(() => setNow(new Date()), reducedMotion ? 30_000 : 1_000);
    return () => window.clearInterval(interval);
  }, [season.id, countdown.ended, reducedMotion]);

  if (countdown.ended) {
    return (
      <div className="border-2 border-border px-3 py-2">
        <p className={LABEL}>Season over</p>
        <p className="mt-1 text-[15px] text-ink-soft">
          {named} has ended. The next season is {following.label}.
        </p>
        <Button
          variant="pixel-outline"
          size="lg"
          className="mt-2 h-11 px-3 md:h-10"
          onClick={() => onOpenNextSeason(following.id)}
        >
          Open {following.label}
        </Button>
      </div>
    );
  }

  const segments = countdownSegments(countdown, { seconds: !reducedMotion });
  const spoken = countdownText(countdown, { seconds: !reducedMotion });

  return (
    <div className="border-2 border-border px-3 py-2">
      <p className={LABEL}>{title ? `${title} ends in` : "Season ends in"}</p>
      <div
        className="mt-1 flex flex-wrap items-end gap-x-3 gap-y-1"
        role="timer"
        aria-live="off"
        aria-label={`${named} ends in ${spoken}`}
      >
        {segments.map((segment) => (
          <span key={segment.unit} className="flex items-baseline gap-1">
            <span className="font-display text-3xl leading-none tabular-nums">{segment.value}</span>
            <span className="text-[13px] uppercase tracking-[0.08em] text-ink-soft">{segment.unit}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
