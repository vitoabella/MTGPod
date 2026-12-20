import { useCallback, useEffect, useRef, useState } from "react";

import { PixelTooltip } from "@/components/pixel-tooltip";
import { accentStyle } from "@/lib/pod-skin";
import {
  OUTLINE_GAP,
  OUTLINE_LANE,
  SECTION_LINE,
  SECTION_OFFSET,
  outlineClears,
  outlineTop,
  pageScrolls,
  sectionOnScreen,
  sectionScrollTop,
  type PageSection,
} from "@/lib/section-pill";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";
import type { PodAccent } from "@shared/api";

type SectionPillProps = {
  /** The sections of this page, in the order they stand. */
  sections: readonly PageSection[];
  /**
   * The accent that fills the marker of the section on screen, for a page that
   * does not set the pod's accent on the page root itself (the Admin page).
   */
  accent?: PodAccent;
};

/**
 * True while a modal dialog or the award screen covers the page. Both would
 * hide the outline anyway; leaving it out of the tab order as well keeps a
 * dialog the only thing a keyboard visitor can reach.
 */
function useModalOpen(): boolean {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const check = () => {
      const modal = document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]');
      const next = modal !== null;
      setOpen((current) => (current === next ? current : next));
    };
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["open", "aria-modal", "role"],
    });
    return () => observer.disconnect();
  }, []);

  return open;
}

/**
 * Brings a section's heading to the top of the page and leaves keyboard focus
 * on it, the way a pressed marker of the outline does. A page may send the
 * visitor to one of its own sections the same way.
 */
export function goToSection(section: Pick<PageSection, "id">, reducedMotion: boolean) {
  const heading = document.getElementById(section.id);
  if (!heading) return;
  const headingTop = heading.getBoundingClientRect().top + window.scrollY;
  // The held pod bar sits at the top of every section of the page, so the
  // heading comes to rest below it rather than under it.
  const heldTop = document.querySelector("[data-sticky-pod-bar]")?.getBoundingClientRect().height ?? 0;
  // A heading is not focusable by itself; -1 lets it take focus without
  // joining the tab order.
  if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
  heading.focus({ preventScroll: true });
  window.scrollTo({
    top: sectionScrollTop(headingTop, SECTION_OFFSET + heldTop),
    behavior: reducedMotion ? "auto" : "smooth",
  });
}

/**
 * A small floating outline of a long page's sections: one square marker per
 * section, in the order they stand, with the section on screen filled in the
 * pod's accent. It hangs at the top right of the window, a step below the top
 * bar, and stays there while the page scrolls. A marker carries its section's
 * name on hover and focus, and pressing it brings that section to the top and
 * leaves keyboard focus on its heading, so a keyboard visitor carries on from
 * there. The page's address is never touched.
 *
 * A page marks the one part the outline must never sit on, its cover, with
 * `data-section-pill-wait`. The outline waits until that part has passed the
 * corner, so the roster on a pod's cover is never hidden by it.
 */
export function SectionPill({ sections, accent }: SectionPillProps) {
  const reducedMotion = useReducedMotion();
  const modalOpen = useModalOpen();
  const [present, setPresent] = useState<readonly PageSection[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [scrollable, setScrollable] = useState(false);
  const [top, setTop] = useState(OUTLINE_GAP);
  const [clear, setClear] = useState(false);
  const presentKey = useRef("");

  const measure = useCallback(() => {
    const found: PageSection[] = [];
    const tops: number[] = [];
    for (const section of sections) {
      const heading = document.getElementById(section.id);
      if (!heading) continue;
      found.push(section);
      tops.push(heading.getBoundingClientRect().top + window.scrollY);
    }

    const key = found.map((section) => section.id).join(" ");
    if (key !== presentKey.current) {
      presentKey.current = key;
      setPresent(found);
    }

    // A held pod bar takes room at the top, so a section counts as on screen
    // only once it has passed the bar, and a pressed marker stops below it.
    const podBar = document.querySelector("[data-sticky-pod-bar]")?.getBoundingClientRect();
    const heldTop = podBar && podBar.top <= 0 ? podBar.height : 0;

    const next = sectionOnScreen(tops, window.scrollY, SECTION_LINE + heldTop);
    setActiveIndex((current) => (current === next ? current : next));

    const longEnough = pageScrolls(document.documentElement.scrollHeight, window.innerHeight);
    setScrollable((current) => (current === longEnough ? current : longEnough));

    // The outline hangs from the top bar's lower edge. The bar grows and shrinks
    // with the window and with the account corner, so it is measured each time.
    const bar = document.querySelector("[data-site-header]");
    const nextTop = Math.max(
      outlineTop(bar ? bar.getBoundingClientRect().bottom + window.scrollY : null),
      heldTop > 0 ? Math.round(heldTop) + OUTLINE_GAP : 0,
    );
    setTop((current) => (current === nextTop ? current : nextTop));

    // The cover is left alone until it has passed the corner. The lane is
    // measured on the window without its scrollbar, which is what the outline
    // is fixed to.
    const cover = document.querySelector("[data-section-pill-wait]")?.getBoundingClientRect();
    const nextClear = cover
      ? outlineClears(cover.bottom, cover.right, nextTop, document.documentElement.clientWidth - OUTLINE_LANE)
      : true;
    setClear((current) => (current === nextClear ? current : nextClear));
  }, [sections]);

  // Measure on every scroll and whenever the page's height changes, which is
  // how a board that is still loading joins the outline, and whenever the top
  // bar changes its height. Work is folded into one frame, so a long page
  // scrolls as smoothly as it did without the pill.
  useEffect(() => {
    let frame = 0;
    const run = () => {
      frame = 0;
      measure();
    };
    const schedule = () => {
      if (frame === 0) frame = window.requestAnimationFrame(run);
    };

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const observer = new ResizeObserver(schedule);
    observer.observe(document.documentElement);
    const bar = document.querySelector("[data-site-header]");
    if (bar) observer.observe(bar);
    schedule();

    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      observer.disconnect();
      if (frame !== 0) window.cancelAnimationFrame(frame);
    };
  }, [measure]);

  function goTo(section: PageSection) {
    goToSection(section, reducedMotion);
  }

  if (modalOpen || !scrollable || !clear || present.length === 0) return null;

  return (
    <nav
      aria-label="Sections of this page"
      data-section-pill=""
      style={accent ? { ...accentStyle(accent), top } : { top }}
      className="pointer-events-none fixed right-5 z-30 border-2 border-border bg-card p-0"
    >
      <ul className="flex flex-col items-center gap-0.5">
        {present.map((section, index) => {
          const active = index === activeIndex;
          return (
            <li key={section.id} className="leading-none">
              <PixelTooltip
                label={section.label}
                content={section.label}
                className="pointer-events-auto"
                cardClassName="left-auto! right-0"
              >
                <button
                  type="button"
                  aria-label={section.label}
                  aria-current={active ? "true" : undefined}
                  onClick={() => goTo(section)}
                  // A touch screen has no hover to open the card with, so the
                  // press itself moves the page and the card follows it.
                  onPointerUp={(event) => {
                    if (event.pointerType !== "mouse") goTo(section);
                  }}
                  className="pointer-events-auto flex size-6 items-center justify-center"
                >
                  <span
                    aria-hidden="true"
                    data-active={active ? "true" : "false"}
                    className={cn(
                      "block size-3 border-2",
                      active
                        ? "border-[var(--pod-accent)] bg-[var(--pod-accent)]"
                        : "border-ink-faint hover:border-foreground",
                    )}
                  />
                </button>
              </PixelTooltip>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
