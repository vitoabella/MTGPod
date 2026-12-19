import { useRef, type MouseEvent, type PointerEvent } from "react";
import { Link } from "react-router";

import addPlayerIcon from "@/assets/icons/add-player.png";
import inviteLinkIcon from "@/assets/icons/invite-link.png";
import podSettingsIcon from "@/assets/icons/pod-settings.png";
import { PixelTooltip } from "@/components/pixel-tooltip";
import { sitePictureSrc, useSite } from "@/lib/site";
import { cn } from "@/lib/utils";

const BUTTON =
  "flex h-11 w-11 shrink-0 items-center justify-center border-2 border-ink-soft bg-transparent transition-colors hover:border-foreground hover:bg-foreground/10 focus-visible:border-foreground md:h-10 md:w-10";

/** The pixel pictures the owner strip offers, each drawn on its own 32px plate. */
export type IconActionPicture = "pod-settings" | "invite-link" | "add-player";

const PICTURES: Record<IconActionPicture, string> = {
  "pod-settings": podSettingsIcon,
  "invite-link": inviteLinkIcon,
  "add-player": addPlayerIcon,
};

type IconActionProps = {
  /** The action's name: the button's name for a screen reader and its card's words. */
  label: string;
  /** The words on the card while it is open, when they differ from the name. */
  card?: string;
  /** Which picture to draw. */
  icon: IconActionPicture;
  /** Where the action leads, for an action that is a link. */
  to?: string;
  /** What the action does, for an action that is a button. */
  onClick?: () => void;
  className?: string;
};

/**
 * One of the pod page's actions as a square icon button. It keeps its name for
 * screen readers, opens the square tooltip card with that name on hover,
 * keyboard focus and a tap, and stands at least 44px square on a phone.
 */
export function IconAction({ label, card, icon, to, onClick, className }: IconActionProps) {
  const lastPointer = useRef<string | null>(null);
  const { site } = useSite();
  // A picture the site's administrator uploaded stands in for the app's own.
  const src = sitePictureSrc(site.pictures, icon) ?? PICTURES[icon];

  // A finger's first tap opens the card rather than pressing the action, so the
  // press must not move focus into the button: focus would open the card early
  // and let the same tap run the action. A mouse press keeps its focus.
  function keepFocusOffTouch(event: MouseEvent<HTMLElement>) {
    if (lastPointer.current !== null && lastPointer.current !== "mouse") event.preventDefault();
  }

  function rememberPointer(event: PointerEvent<HTMLElement>) {
    lastPointer.current = event.pointerType;
  }

  const press = {
    onPointerDown: rememberPointer,
    onMouseDown: keepFocusOffTouch,
    "aria-label": label,
    className: cn(BUTTON, className),
  };

  const picture = (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={32}
      height={32}
      className="h-8 w-8 [image-rendering:pixelated]"
    />
  );

  return (
    // The card hangs from the action's right edge, because these keys stand at the
    // right of the strip and a card opening to the right would leave the window.
    <PixelTooltip label={label} content={card ?? label} cardClassName="left-auto right-0">
      {to ? (
        <Link to={to} {...press}>
          {picture}
        </Link>
      ) : (
        <button type="button" {...press} onClick={onClick}>
          {picture}
        </button>
      )}
    </PixelTooltip>
  );
}
