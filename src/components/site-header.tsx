import type { ReactNode } from "react";
import { Link } from "react-router";

import { cn } from "@/lib/utils";

export const NAV_LINK =
  "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft hover:text-foreground focus-visible:text-foreground";

type SiteHeaderProps = {
  /** Section links or other quiet navigation, placed after the wordmark. */
  nav?: ReactNode;
  /** One action at the far right, usually the primary button. */
  action?: ReactNode;
  /** Where the wordmark leads. Defaults to the front door. */
  homeTo?: string;
  /**
   * Asked before the wordmark navigates home. Return false to keep the visitor
   * where they are (for example while an unsaved owner link is on screen).
   */
  homeGuard?: () => boolean;
};

/** The cabinet's top bar: gold wordmark, quiet section links, one action. */
export function SiteHeader({ nav, action, homeTo = "/", homeGuard }: SiteHeaderProps) {
  return (
    <header className="border-b-2 border-border">
      <a
        href="#content"
        className="absolute left-4 top-3 z-50 -translate-y-24 border-2 border-foreground bg-background px-3 py-2 text-[15px] transition-transform focus:translate-y-0 motion-reduce:transition-none"
      >
        Skip to content
      </a>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 md:px-6">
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
        {nav ? (
          <nav aria-label="Sections" className="order-last flex w-full items-center gap-5 md:order-none md:ml-6 md:w-auto">
            {nav}
          </nav>
        ) : null}
        {action ? <div className="ml-auto flex items-center gap-3">{action}</div> : null}
      </div>
    </header>
  );
}

/** The footer every screen shares: the pod's own facts and the calm fine print. */
export function SiteFooter({ children }: { children: ReactNode }) {
  return (
    <footer className="mt-auto border-t-2 border-border">
      <div className="mx-auto max-w-6xl px-4 py-5 text-[13px] leading-relaxed text-ink-faint md:px-6">{children}</div>
    </footer>
  );
}
