import { useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import { SoundToggle } from "@/components/awards/sound-toggle";
import { signOut, useSession } from "@/lib/auth-client";
import { authHref } from "@/lib/auth-validation";
import { PODS_BOARD_NAME } from "@/lib/leaderboard-view";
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
  /**
   * False on the demo, which must not call the API: the account corner becomes a
   * plain "Demo" label instead of a session lookup.
   */
  account?: boolean;
};

/** The account corner: a quiet sign-in link, or the visitor's name and its two actions. */
function HeaderAccount() {
  const { data: session, isPending } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  if (isPending) return null;

  if (!session?.user) {
    const here = `${location.pathname}${location.search}`;
    return (
      <Link to={authHref("signin", here)} className={NAV_LINK}>
        Sign in
      </Link>
    );
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      // A fresh load drops everything the signed-in account was allowed to see.
      navigate(0);
    }
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-1">
      <span
        className="max-w-[12rem] truncate text-[13px] font-bold uppercase tracking-[0.08em] text-foreground"
        title={session.user.name}
      >
        <span className="sr-only">Display name: </span>
        {session.user.name}
      </span>
      <Link to="/me" className={NAV_LINK}>
        My profile
      </Link>
      <button type="button" onClick={() => void handleSignOut()} className={NAV_LINK} disabled={signingOut}>
        {signingOut ? "Signing out…" : "Sign out"}
      </button>
    </div>
  );
}

/** The cabinet's top bar: gold wordmark, quiet section links, one action and the account. */
export function SiteHeader({ nav, action, homeTo = "/", homeGuard, account = true }: SiteHeaderProps) {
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
        <Link to="/leaderboard" className={cn(NAV_LINK, "shrink-0")}>
          {PODS_BOARD_NAME}
        </Link>
        {nav ? (
          <nav aria-label="Sections" className="order-last flex w-full items-center gap-5 md:order-none md:ml-6 md:w-auto">
            {nav}
          </nav>
        ) : null}
        <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-3">
          {action}
          <SoundToggle className="h-11 px-3 md:h-10" />
          {account ? (
            <HeaderAccount />
          ) : (
            <span className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-faint">Demo</span>
          )}
        </div>
      </div>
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
