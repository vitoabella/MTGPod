import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import { PlayerFace } from "@/components/player-face";
import { authHref } from "@/lib/auth-validation";
import { signOut, useSession } from "@/lib/auth-client";
import {
  accountMenuLinks,
  CREATE_POD_PATH,
  PROFILE_PODS_ANCHOR,
  podBarAction,
  podMenuEntries,
  type PodMenuEntry,
} from "@/lib/account-corner-view";
import { useAccountSummary, type AccountSummaryState } from "@/lib/account-summary";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";
import { DEFAULT_PLAYER_CARD, type PlayerCard, type PodAccent, type SessionUser } from "@shared/api";

const NAV_LINK =
  "inline-flex min-h-11 items-center text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft hover:text-foreground focus-visible:text-foreground md:min-h-10";

/** The account's card is drawn in the design's default gold, as My profile dresses it. */
const AVATAR_ACCENT: PodAccent = "gold";

/** The bar's pod control: a quiet label with a full 44px row on a phone. */
const POD_TRIGGER =
  "flex min-h-11 shrink-0 items-center px-2 text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft transition-colors hover:text-foreground focus-visible:text-foreground md:min-h-10";

/** The avatar: a 32px portrait in a square that is 44px on a phone and 40px from md. */
const AVATAR =
  "flex size-11 shrink-0 items-center justify-center border-2 border-border bg-transparent transition-colors hover:border-foreground focus-visible:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground md:size-10";

const PANEL = "max-h-[70vh] w-72 max-w-[calc(100vw-2rem)] overflow-y-auto border-2 border-foreground bg-card py-1";

const ITEM =
  "flex min-h-11 w-full items-center gap-2 px-3 text-left text-[13px] font-bold uppercase tracking-[0.08em] text-foreground hover:bg-accent focus-visible:bg-accent focus-visible:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-foreground md:min-h-10";

type DropdownTriggerProps = {
  ref: (element: HTMLElement | null) => void;
  "aria-haspopup": "true";
  "aria-expanded": boolean;
  "aria-controls": string | undefined;
  onFocus: (event: React.FocusEvent<HTMLElement>) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => void;
  onPointerDown: (event: React.PointerEvent<HTMLElement>) => void;
  onPointerUp: (event: React.PointerEvent<HTMLElement>) => void;
  onClick: (event: React.MouseEvent<HTMLElement>) => void;
};

type DropdownProps = {
  /**
   * What a press on the trigger does when the menu is open. `opens` keeps it
   * open (a button); `follows` lets the trigger's own link run (My Pods).
   */
  mode: "opens" | "follows";
  /** Draws the one focusable trigger. Its props must all go on that element. */
  trigger: (props: DropdownTriggerProps) => ReactNode;
  /** The panel's rows. Each action carries `data-menu-item=""` so the arrow keys find it. */
  children: (api: { close: () => void }) => ReactNode;
  panelClassName?: string;
};

/**
 * A square dropdown in the cabinet's style. It opens on hover, on keyboard
 * focus and on a press, and closes on Escape (which returns focus to its
 * trigger), on a press elsewhere, or when focus leaves it. The panel follows
 * its trigger in the tab order, and the arrow keys step through its actions.
 *
 * A finger has no hover to read the panel with: the first tap opens it and
 * the next tap runs an action, as the sound key and the section outline do.
 */
function Dropdown({ mode, trigger, children, panelClassName }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const [pendingFocus, setPendingFocus] = useState<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pointerType = useRef<string | null>(null);
  const suppressClick = useRef(false);
  const skipFocusOpen = useRef<HTMLElement | null>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // Focusing the trigger opens the panel, so a focus that is asked for after
  // Escape must not open it again on its way back.
  function close(restoreFocus = false) {
    setOpen(false);
    const element = triggerRef.current;
    if (restoreFocus && element) {
      skipFocusOpen.current = element;
      element.focus({ preventScroll: true });
    }
  }

  function items(): HTMLElement[] {
    return Array.from(panelRef.current?.querySelectorAll<HTMLElement>("[data-menu-item]") ?? []);
  }

  useEffect(() => {
    if (!open || pendingFocus === null) return;
    const all = items();
    if (all.length > 0) all[Math.min(pendingFocus, all.length - 1)]?.focus();
    setPendingFocus(null);
    // The panel is drawn by now; `items` reads it from the DOM.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pendingFocus]);

  const triggerProps: DropdownTriggerProps = {
    ref: (element) => {
      triggerRef.current = element;
    },
    "aria-haspopup": "true",
    "aria-expanded": open,
    "aria-controls": open ? panelId : undefined,
    onFocus: (event) => {
      if (skipFocusOpen.current === event.currentTarget) {
        skipFocusOpen.current = null;
        return;
      }
      setOpen(true);
    },
    onKeyDown: (event) => {
      // A key press is never a finger, even on a machine that has a touch screen.
      pointerType.current = null;
      if (event.key === "Escape") {
        if (open) {
          event.preventDefault();
          close();
        }
        return;
      }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        setPendingFocus(event.key === "ArrowDown" ? 0 : Number.MAX_SAFE_INTEGER);
        setOpen(true);
      }
    },
    onPointerDown: (event) => {
      pointerType.current = event.pointerType;
      suppressClick.current = false;
    },
    onPointerUp: (event) => {
      // A finger's first tap opens the panel as it lifts, whether or not the
      // browser goes on to make a click of it.
      if (event.pointerType !== "touch" || open) return;
      suppressClick.current = true;
      setOpen(true);
    },
    onClick: (event) => {
      if (pointerType.current === "touch") {
        if (suppressClick.current) {
          event.preventDefault();
          suppressClick.current = false;
          return;
        }
        if (!open) {
          // The first tap reads the menu; the next one runs an action.
          event.preventDefault();
          setOpen(true);
          return;
        }
      }
      if (mode === "follows") return;
      if (!open) {
        setOpen(true);
        return;
      }
      // Enter on an open menu reaches its first action.
      if (event.detail === 0) setPendingFocus(0);
    },
  };

  function onPanelKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      close(true);
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      setPendingFocus(event.key === "Home" ? 0 : Number.MAX_SAFE_INTEGER);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;

    const all = items();
    if (all.length === 0) return;
    event.preventDefault();
    const index = all.indexOf(document.activeElement as HTMLElement);
    if (index < 0) {
      setPendingFocus(event.key === "ArrowDown" ? 0 : Number.MAX_SAFE_INTEGER);
      return;
    }
    const next = event.key === "ArrowDown" ? index + 1 : index - 1;
    all[Math.max(0, Math.min(all.length - 1, next))]?.focus();
  }

  return (
    <div
      ref={rootRef}
      className="relative"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setOpen(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse" && !rootRef.current?.contains(document.activeElement)) setOpen(false);
      }}
      onBlur={(event) => {
        if (!rootRef.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      {trigger(triggerProps)}
      {open ? (
        <div
          ref={panelRef}
          id={panelId}
          onKeyDown={onPanelKeyDown}
          className="absolute right-0 top-full z-40 pt-2"
        >
          <div className={cn(PANEL, panelClassName)}>{children({ close: () => close() })}</div>
        </div>
      ) : null}
    </div>
  );
}

/** One pod in the My Pods dropdown: its name, its role when the account has one, and its page. */
function PodRow({ entry, onChosen }: { entry: PodMenuEntry; onChosen: () => void }) {
  return (
    <li>
      <Link to={entry.to} data-menu-item="" className={ITEM} onClick={onChosen}>
        <span className="min-w-0 break-words">{entry.name}</span>
        {entry.role ? (
          <span className="ml-auto shrink-0 text-[13px] font-normal normal-case tracking-normal text-ink-faint">
            {entry.role}
          </span>
        ) : null}
      </Link>
    </li>
  );
}

/** My Pods: the account's pods, then the way to a new one. */
function PodsMenu({
  status,
  entries,
  label,
  to,
}: {
  status: AccountSummaryState["status"];
  entries: PodMenuEntry[];
  label: string;
  to: string;
}) {
  const location = useLocation();
  const reducedMotion = useReducedMotion();
  const atPods = location.pathname === "/me" && location.hash === `#${PROFILE_PODS_ANCHOR}`;

  return (
    <Dropdown
      mode="follows"
      trigger={(props) => {
        const { onClick, ...rest } = props;
        return (
          <Link
            to={to}
            {...rest}
            className={POD_TRIGGER}
            onClick={(event) => {
              onClick(event);
              // The address is already the pods section, so the link changes
              // nothing: bring the section back up under the bar instead.
              if (event.defaultPrevented || !atPods) return;
              event.preventDefault();
              document.getElementById(PROFILE_PODS_ANCHOR)?.scrollIntoView({
                block: "start",
                behavior: reducedMotion ? "auto" : "smooth",
              });
            }}
          >
            {label}
          </Link>
        );
      }}
    >
      {({ close }) => (
        <nav aria-label="Your pods">
          {status === "idle" || status === "loading" ? (
            <p className="px-3 py-2 text-[13px] leading-snug text-ink-faint">Loading your pods…</p>
          ) : null}
          {status === "error" ? (
            <p className="px-3 py-2 text-[13px] leading-snug text-ink-faint">Your pods did not load.</p>
          ) : null}
          {entries.length > 0 ? (
            <ul>
              {entries.map((entry) => (
                <PodRow key={entry.podName} entry={entry} onChosen={close} />
              ))}
            </ul>
          ) : null}
          <div className="border-t-2 border-border">
            <Link to={CREATE_POD_PATH} data-menu-item="" className={ITEM} onClick={close}>
              Create a pod
            </Link>
          </div>
        </nav>
      )}
    </Dropdown>
  );
}

/** The quiet way to a first pod, when the account has joined none. */
function CreatePodLink() {
  return (
    <Link to={CREATE_POD_PATH} className={POD_TRIGGER}>
      Create a pod
    </Link>
  );
}

/** The avatar and its menu: My profile, Settings, Admin for a site administrator, and Sign out. */
function AvatarMenu({
  user,
  card,
  status,
  siteAdmin,
  signingOut,
  onSignOut,
}: {
  user: SessionUser;
  card: PlayerCard | null;
  status: AccountSummaryState["status"];
  /** True when the account is a site administrator, whose menu also offers the Admin page. */
  siteAdmin: boolean;
  signingOut: boolean;
  onSignOut: () => void;
}) {
  const label = user.name.trim() ? `Account menu for ${user.name}` : "Account menu";
  const picture = card ?? (status === "error" ? DEFAULT_PLAYER_CARD : null);

  return (
    <Dropdown
      mode="opens"
      trigger={(props) => (
        <button
          type="button"
          {...props}
          aria-label={label}
          aria-busy={status === "loading" || status === "idle"}
          className={AVATAR}
        >
          {picture ? (
            <PlayerFace player={{ card: picture }} accent={AVATAR_ACCENT} />
          ) : (
            <span aria-hidden="true" className="size-8 bg-border" />
          )}
        </button>
      )}
    >
      {({ close }) => (
        <ul aria-label="Account menu">
          {accountMenuLinks(siteAdmin).map((link) => (
            <li key={link.to}>
              <Link to={link.to} data-menu-item="" className={ITEM} onClick={close}>
                {link.label}
              </Link>
            </li>
          ))}
          <li className="border-t-2 border-border">
            <button
              type="button"
              data-menu-item=""
              className={ITEM}
              disabled={signingOut}
              onClick={() => {
                close();
                onSignOut();
              }}
            >
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </li>
        </ul>
      )}
    </Dropdown>
  );
}

/** The signed-in corner: My Pods, then the avatar's menu at the far right. */
function SignedInCorner({ user }: { user: SessionUser }) {
  const { status, profile } = useAccountSummary(true);
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  const action = podBarAction(profile?.pods ?? null);
  const entries = podMenuEntries(profile?.pods ?? []);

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
    <div className="flex shrink-0 items-center gap-1 md:gap-2">
      {action.kind === "create" ? (
        <CreatePodLink />
      ) : (
        <PodsMenu status={status} entries={entries} label={action.label} to={action.to} />
      )}
      <AvatarMenu
        user={user}
        card={profile?.card ?? null}
        status={status}
        siteAdmin={profile?.siteAdmin ?? false}
        signingOut={signingOut}
        onSignOut={() => void handleSignOut()}
      />
    </div>
  );
}

/**
 * The account corner of the top bar. Signed out it is one quiet Sign in link,
 * as before. Signed in it is the account's pods and its avatar: the portrait
 * of the character on its player card, at the far right, whose menu holds My
 * profile and Sign out. The pods and the card are asked for the first time the
 * signed-in corner is drawn, and kept for the rest of the visit.
 */
export function AccountCorner() {
  const { data: session, isPending } = useSession();
  const location = useLocation();

  if (isPending) return null;

  if (!session?.user) {
    const here = `${location.pathname}${location.search}`;
    return (
      <Link to={authHref("signin", here)} className={NAV_LINK}>
        Sign in
      </Link>
    );
  }

  return <SignedInCorner user={session.user} />;
}
