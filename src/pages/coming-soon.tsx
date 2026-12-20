import { Link, useLocation } from "react-router";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { NotFoundPage } from "@/pages/not-found";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { NOT_OPEN_YET, NOT_OPEN_YET_TAG } from "@/lib/site-nav";
import { useDocumentTitle } from "@/lib/use-document-title";

/** A printed tag in Soft Ink: the calm of the two the cabinet prints. */
const TAG = "border-2 border-border px-1.5 py-0.5 text-[13px] font-bold uppercase tracking-[0.06em] text-ink-soft";

/**
 * A screen the top bar names before anything stands behind it, such as
 * Mini-games or Report / Suggest. It keeps the cabinet's own frame, the trail,
 * the title and the footer, so it reads as one of its screens; it says what
 * will stand there, prints that it is not open yet, and offers the way home.
 * Nothing else can be done on it until the screen is built.
 *
 * What each screen says is kept with the bar's links (`src/lib/site-nav.ts`),
 * so a link and its screen are always named the same.
 */
export function ComingSoonPage() {
  const { pathname } = useLocation();
  const screen = NOT_OPEN_YET[pathname];

  useDocumentTitle(screen ? `${screen.title} · MTGPod` : "MTGPod");

  // An address with no such screen behind it is one of the site's missing screens.
  if (!screen) return <NotFoundPage />;

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader />

      <main id="content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: screen.title }]} className="mb-4" />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="font-display text-4xl leading-none md:text-6xl">{screen.title}</h1>
          <span className={TAG}>{NOT_OPEN_YET_TAG}</span>
        </div>
        <p className="mt-3 max-w-prose text-[15px] leading-relaxed text-ink-soft">{screen.note}</p>
        <div className="mt-6">
          <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" asChild>
            <Link to="/">Back to home</Link>
          </Button>
        </div>
      </main>

      <SiteFooter>
        <p>MTGPod · Commander games, recorded by hand after play, kept season by season.</p>
      </SiteFooter>
    </div>
  );
}
