import { useState } from "react";

import { Glyph } from "@/components/pixel-glyph";
import { closeAnnouncement, isAnnouncementClosed } from "@/lib/announcement";
import { playTap } from "@/lib/sound";
import { useSite } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * The administrator's announcement, as a strip under the bar of every page.
 * A visitor can close it; the browser remembers the announcement's id, so it
 * stays closed until a new announcement arrives.
 */
export function AnnouncementStrip() {
  const { site } = useSite();
  const announcement = site.announcement;
  const [closedHere, setClosedHere] = useState<string | null>(null);

  if (!announcement || closedHere === announcement.id || isAnnouncementClosed(announcement.id)) return null;

  return (
    <div
      role="region"
      aria-label="Announcement"
      data-announcement=""
      className="border-t-2 border-border bg-amber/10"
    >
      <div className="mx-auto flex max-w-6xl items-start gap-3 px-4 py-2 md:px-6">
        <span aria-hidden="true" className="mt-0.5 shrink-0">
          <Glyph name="star" />
        </span>
        <p className="min-w-0 flex-1 pt-0.5 text-[15px] leading-snug text-foreground">{announcement.text}</p>
        <button
          type="button"
          aria-label="Close this announcement"
          onClick={() => {
            playTap();
            closeAnnouncement(announcement.id);
            setClosedHere(announcement.id);
          }}
          className={cn(
            "-mr-2 flex size-11 shrink-0 items-center justify-center font-display text-2xl leading-none text-ink-soft",
            "hover:text-foreground focus-visible:text-foreground md:size-10",
          )}
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
    </div>
  );
}
