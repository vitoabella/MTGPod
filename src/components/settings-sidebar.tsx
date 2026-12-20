import { useRef, type KeyboardEvent } from "react";

import {
  podSettingsPanelId,
  podSettingsTabId,
  type PodSettingsSectionGroup,
  type PodSettingsSectionId,
} from "@/lib/pod-settings-sections";
import { accentStyle } from "@/lib/pod-skin";
import { cn } from "@/lib/utils";
import type { PodAccent } from "@shared/api";

type SettingsSidebarProps = {
  /** The sections the page can show, in their groups, in the order they stand. */
  groups: readonly PodSettingsSectionGroup[];
  /** The section on screen. */
  active: PodSettingsSectionId;
  onSelect: (id: PodSettingsSectionId) => void;
  /** The sections that hold changes not saved yet, each marked with an amber square. */
  unsaved: ReadonlySet<PodSettingsSectionId>;
  /** The pod's accent, which fills the mark of the section on screen. */
  accent: PodAccent;
};

const TAB =
  "flex min-h-11 items-center gap-2 px-2 text-left text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft hover:text-foreground focus-visible:text-foreground md:min-h-10";
const GROUP_LABEL = "hidden px-2 pb-1 text-[13px] font-bold uppercase tracking-[0.08em] text-ink-faint lg:block";

/**
 * The settings' sections as a column of tabs: one marker and one name per
 * section, in the order they stand, under a quiet label for each group. The
 * marker of the section on screen is filled with the pod's accent and the
 * others are outlined, as the page outline draws them. A section with changes
 * not saved yet carries an amber square, so leaving it does not lose sight of
 * them. The arrow keys, Home and End move through the tabs and choose as they
 * go, and each tab names the panel it shows.
 *
 * From 1024px the column stands at the left of the panels and holds to the top
 * of the window while they scroll. Below that it is a wrapping strip of the
 * same tabs over the panel, with the groups kept for screen readers alone.
 */
export function SettingsSidebar({ groups, active, onSelect, unsaved, accent }: SettingsSidebarProps) {
  const root = useRef<HTMLDivElement>(null);

  function tabs(): HTMLButtonElement[] {
    return Array.from(root.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]') ?? []);
  }

  /** Focuses the tab at an index of the whole sidebar, and chooses it, as a list of tabs does. */
  function step(to: number) {
    const all = tabs();
    if (all.length === 0) return;
    const index = ((to % all.length) + all.length) % all.length;
    const next = all[index];
    next?.focus();
    next?.click();
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    switch (event.key) {
      case "ArrowDown":
      case "ArrowRight":
        event.preventDefault();
        step(index + 1);
        return;
      case "ArrowUp":
      case "ArrowLeft":
        event.preventDefault();
        step(index - 1);
        return;
      case "Home":
        event.preventDefault();
        step(0);
        return;
      case "End": {
        event.preventDefault();
        step(tabs().length - 1);
        return;
      }
      default:
    }
  }

  // The tabs are numbered across the groups, so the keys move through the whole sidebar.
  let index = 0;

  return (
    <div ref={root} style={accentStyle(accent)} className="min-w-0 lg:sticky lg:top-6 lg:self-start">
      <nav aria-label="Sections of the pod settings" className="flex flex-col lg:w-56 lg:gap-5">
        {groups.map((group) => {
          const labelId = `settings-group-${group.label.toLowerCase().replace(/[^a-z]+/g, "-")}`;
          return (
            <div key={group.label} className="min-w-0">
              <p id={labelId} className={GROUP_LABEL}>
                {group.label}
              </p>
              <div
                role="tablist"
                aria-labelledby={labelId}
                className="flex flex-wrap gap-x-1 lg:flex-col lg:flex-nowrap lg:gap-0"
              >
                {group.sections.map((section) => {
                  index += 1;
                  const current = index - 1;
                  const selected = section.id === active;
                  return (
                    <button
                      key={section.id}
                      id={podSettingsTabId(section.id)}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-controls={podSettingsPanelId(section.id)}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => onSelect(section.id)}
                      onKeyDown={(event) => onKeyDown(event, current)}
                      className={cn(TAB, selected && "text-foreground")}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "block size-3 shrink-0 border-2",
                          selected ? "border-[var(--pod-accent)] bg-[var(--pod-accent)]" : "border-ink-faint",
                        )}
                      />
                      <span>{section.label}</span>
                      {unsaved.has(section.id) ? (
                        <>
                          <span aria-hidden="true" className="ml-auto block size-2 shrink-0 bg-amber" />
                          <span className="sr-only">, not saved yet</span>
                        </>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>
    </div>
  );
}
