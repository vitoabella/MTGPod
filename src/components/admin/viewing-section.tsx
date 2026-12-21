/**
 * The Viewing section of the Admin page: the way to the three galleries, which
 * show every trophy and its award, every piece of pixel art, and the tiered
 * board with its climbs. They are drawn with sample data, so an administrator
 * can watch each one without touching a pod.
 */
import { Link } from "react-router";

import { SectionHeading } from "@/components/section-heading";
import { Button } from "@/components/ui/button";
import { PODS_BOARD_NAME } from "@/lib/leaderboard-view";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const PANEL = "border-2 border-border p-3";

const GALLERIES = [
  {
    to: "/dev/trophies",
    title: "Every trophy",
    text: "Every trophy the app awards, with its badge at each of its steps and the scene and sound it plays.",
    action: "Watch the awards",
  },
  {
    to: "/dev/pixels",
    title: "Every piece of pixel art",
    text: "The palette as a swatch sheet, and every portrait, character, glyph, frame and scene at the size it ships at.",
    action: "Open the pixel sheet",
  },
  {
    to: "/dev/board",
    title: `${PODS_BOARD_NAME} board`,
    text: "The tiered board drawn with sample pods, playing the board's three climbs: a rise, a promotion, and a pod's first arrival on the board.",
    action: "Play the climbs",
  },
  {
    to: "/dev/profile",
    title: "My profile",
    text: "My Decks, the top of My profile and the statistics page, drawn with the demo pod's sample games.",
    action: "Open My profile",
  },
] as const;

export function ViewingSection() {
  return (
    <section aria-labelledby="admin-viewing-heading" className="mt-10 border-t-2 border-border pt-8">
      <SectionHeading id="admin-viewing-heading">Viewing</SectionHeading>
      <p className="mt-4 max-w-prose text-[15px] leading-relaxed text-ink-soft">
        Four galleries, drawn with sample data. An administrator may open each of them on the live site; nobody else
        can. Animations themselves are not changed here.
      </p>
      <ul className="mt-5 grid gap-4 md:grid-cols-2">
        {GALLERIES.map((gallery) => (
          <li key={gallery.to} className={`${PANEL} flex flex-col`}>
            <h3 className="font-display text-2xl leading-none">{gallery.title}</h3>
            <p className={`${LABEL} mt-1 break-all`}>{gallery.to}</p>
            <p className="mt-2 flex-1 text-[15px] leading-relaxed text-ink-soft">{gallery.text}</p>
            <Button variant="pixel-outline" size="lg" className="mt-4 h-11 px-4 md:h-10" asChild>
              <Link to={gallery.to}>{gallery.action}</Link>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
