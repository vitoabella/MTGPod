import {
  cloneElement,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";

type DescribedElement = ReactElement<{ "aria-describedby"?: string }>;

type PixelTooltipProps = {
  /** The accessible name of the thing the card explains. */
  label: string;
  /** What the card says: a trophy's name, step and points, or how a figure is worked out. */
  content: ReactNode;
  /** The trigger: one button or focusable element. */
  children: DescribedElement;
  className?: string;
  /** The card's own width, for a long line. */
  cardClassName?: string;
};

/**
 * A square card that explains what it sits beside. It opens on hover, on
 * keyboard focus and on a tap, closes with Escape or a tap elsewhere, and sits
 * outside its trigger rather than over it. On a touch screen the first tap
 * opens the card; the trigger's own action runs on the second tap.
 */
export function PixelTooltip({ label, content, children, className, cardClassName }: PixelTooltipProps) {
  const id = useId();
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [above, setAbove] = useState(false);

  useEffect(() => {
    if (!open) return;
    const rect = wrapperRef.current?.getBoundingClientRect();
    // Flip above only when the card would run off the bottom and there is room above.
    setAbove(rect ? window.innerHeight - rect.bottom < 200 && rect.top > 200 : false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  return (
    <span
      ref={wrapperRef}
      className={cn("relative inline-flex min-w-0", className)}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setOpen(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse" && !wrapperRef.current?.contains(document.activeElement)) setOpen(false);
      }}
      onFocusCapture={() => setOpen(true)}
      onBlurCapture={(event) => {
        if (!wrapperRef.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
      onClickCapture={(event) => {
        if (open) return;
        event.preventDefault();
        event.stopPropagation();
        setOpen(true);
      }}
      onKeyDownCapture={(event) => {
        if (event.key === "Escape" && open) {
          event.stopPropagation();
          setOpen(false);
        }
      }}
    >
      {cloneElement(children, { "aria-describedby": open ? id : undefined })}
      {open ? (
        <span
          id={id}
          role="tooltip"
          aria-label={label}
          className={cn(
            "pointer-events-none absolute left-0 z-40 w-max max-w-[18rem] border-2 border-foreground bg-card px-2 py-1.5 text-left text-[13px] leading-snug text-foreground",
            above ? "bottom-full mb-2" : "top-full mt-2",
            cardClassName,
          )}
        >
          {content}
        </span>
      ) : null}
    </span>
  );
}
