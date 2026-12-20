import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";

import { AccountCorner } from "@/components/account-corner";
import { AnnouncementStrip } from "@/components/announcement-strip";
import { SoundToggle } from "@/components/awards/sound-toggle";
import { Button } from "@/components/ui/button";
import { VisitorOnly } from "@/components/visitor-only";
import { useSession } from "@/lib/auth-client";
import { siteLinkIsCurrent, siteLinksFor, type SiteLink } from "@/lib/site-nav";
import { useLoadSite } from "@/lib/site";
import { cn } from "@/lib/utils";

/** A quiet link in the bar: a 13px uppercase label in Soft Ink that brightens to cream. */
const NAV_LINK =
  "inline-flex min-h-11 items-center text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft hover:text-foreground focus-visible:text-foreground md:min-h-10";

type SiteHeaderProps = {
  /** One action at the far right, usually the primary button. */
  action?: ReactNode;
  /**
   * Offers the demo pod in the bar's corner. Only a visitor sees it: the demo
   * is the front door's sample of a pod, not a tool for an account.
   */
  demo?: boolean;
  /**
   * Where the wordmark leads. Defaults to home: the front door for a visitor,
   * the board of pods for an account.
   */
  homeTo?: string;
  /**
   * Asked before the wordmark navigates home. Return false to keep the visitor
   * where they are (for example while an unsaved owner link is on screen).
   */
  homeGuard?: () => boolean;
  /**
   * False on the demo, which must not call the API: the account corner becomes a
   * plain "Demo" label instead of a session lookup, and what a visitor sees is
   * simply drawn.
   */
  account?: boolean;
};

/** Draws what it is given. Stands in for the visitor's part of the bar on the demo, which asks no session. */
function Always({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

/** The demo pod as a quiet outline action, for a visitor who has not made a pod of their own. */
function DemoPodAction() {
  return (
    <Button variant="pixel-outline" size="lg" className="h-11 px-3 md:h-10" asChild>
      <Link to="/demo">Demo pod</Link>
    </Button>
  );
}

/** One of the bar's own links. The page on screen keeps its link in cream, as a trail does. */
function SiteNavLink({ link, current }: { link: SiteLink; current: boolean }) {
  return (
    <Link
      to={link.to}
      aria-current={current ? "page" : undefined}
      className={cn(NAV_LINK, current && "text-foreground")}
    >
      {link.label}
    </Link>
  );
}

type SiteNavProps = {
  /** Where the wordmark leads, and whether it may leave the page now. */
  homeTo: string;
  homeGuard?: () => boolean;
  /** True for an account, which is also shown the links a visitor never sees. */
  signedIn: boolean;
};

/**
 * The site's map: the gold wordmark, then the site's links. The links sit
 * closer to each other than to the wordmark, so the wordmark reads as the
 * cabinet's name and the rest as its menu.
 *
 * On a phone the links leave their row and flow with the rest of the bar, so
 * a link and the account's corner can share a row instead of each standing
 * alone on one.
 */
function SiteNav({ homeTo, homeGuard, signedIn }: SiteNavProps) {
  const { pathname } = useLocation();

  return (
    <>
      <Link
        to={homeTo}
        onClick={(event) => {
          if (homeGuard && !homeGuard()) event.preventDefault();
        }}
        className={cn(
          "font-display text-3xl leading-none text-gold md:text-4xl",
          "focus-visible:outline-offset-4",
        )}
      >
        MTGPod
      </Link>
      <nav aria-label="Site" className="flex flex-wrap items-center gap-x-5 gap-y-0 max-md:contents md:ml-2">
        {siteLinksFor(signedIn).map((link) => (
          <SiteNavLink key={link.to} link={link} current={siteLinkIsCurrent(link, pathname, signedIn)} />
        ))}
      </nav>
    </>
  );
}

/**
 * The map on a real page. It asks who is reading before it draws an account's
 * links, so they never flash in front of a visitor and then leave.
 */
function SessionSiteNav(props: Omit<SiteNavProps, "signedIn">) {
  const { data: session, isPending } = useSession();
  return <SiteNav {...props} signedIn={!isPending && Boolean(session?.user)} />;
}

/**
 * The cabinet's top bar: the gold wordmark, the site's links, one action, the
 * sound key and the account.
 *
 * The bar is the site's map, and it reads the same way on every page. The
 * wordmark leads home: the front door for a visitor, and the board of pods for
 * an account, which is where the account's games feed its pod's place. After
 * the wordmark stands the link to the board of pods, which everyone sees, and
 * for an account only Mini-games and Report / Suggest, two screens that are
 * not open yet. Where a page asks for it, a visitor is also offered the demo
 * pod. A page's own sections are not linked here: the floating outline and the
 * trail do that work.
 */
export function SiteHeader({
  action,
  demo = false,
  homeTo = "/",
  homeGuard,
  account = true,
}: SiteHeaderProps) {
  // The part of the bar that only a visitor sees.
  const Visitor = account ? VisitorOnly : Always;
  // What the whole site shares is read once from the bar of a real page. The demo makes no request.
  useLoadSite(account);
  const map = { homeTo, homeGuard };

  return (
    <header data-site-header="" className="border-b-2 border-border">
      <a
        href="#content"
        className="absolute left-4 top-3 z-50 -translate-y-24 border-2 border-foreground bg-background px-3 py-2 text-[15px] transition-transform focus:translate-y-0 motion-reduce:transition-none"
      >
        Skip to content
      </a>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 md:px-6">
        {/* The demo asks no session, so there the visitor's map is simply drawn. */}
        {account ? <SessionSiteNav {...map} /> : <SiteNav {...map} signedIn={false} />}
        <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-3">
          {action}
          {demo ? (
            <Visitor>
              <DemoPodAction />
            </Visitor>
          ) : null}
          <SoundToggle />
          {account ? (
            <AccountCorner />
          ) : (
            <span className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-faint">Demo</span>
          )}
        </div>
      </div>
      {/* The strip stands inside the bar, so the floating outline hangs below both. The demo asks nothing of the API. */}
      {account ? <AnnouncementStrip /> : null}
    </header>
  );
}

/** The footer every screen shares: the pod's own facts and the calm fine print. */
export function SiteFooter({ children }: { children: ReactNode }) {
  return (
    <footer className="mt-auto border-t-2 border-border">
      <div className="mx-auto max-w-6xl px-4 py-5 text-[13px] leading-relaxed text-ink-faint md:px-6">
        {children}
        <p className="mt-2">Mana and Keyrune fonts by Andrew Gioia.</p>
      </div>
    </footer>
  );
}
