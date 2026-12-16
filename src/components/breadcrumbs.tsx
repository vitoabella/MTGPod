import { Link } from "react-router";

import { cn } from "@/lib/utils";

export type Crumb = {
  label: string;
  /** Where the crumb leads. The last crumb, the page on screen, has none. */
  to?: string;
};

type BreadcrumbsProps = {
  items: readonly Crumb[];
  className?: string;
  /**
   * Asked before a crumb leaves this page. Return false to keep the visitor
   * here, as while an unsaved owner link is on screen.
   */
  guard?: () => boolean;
};

const LINK =
  "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft underline-offset-4 hover:text-foreground focus-visible:text-foreground";

/** A stepped pixel chevron, pointing at the crumb that follows. */
function CrumbMark() {
  return (
    <svg aria-hidden="true" width="6" height="10" viewBox="0 0 6 10" fill="currentColor" className="shrink-0">
      <rect x="0" y="0" width="2" height="2" />
      <rect x="2" y="2" width="2" height="2" />
      <rect x="4" y="4" width="2" height="2" />
      <rect x="2" y="6" width="2" height="2" />
      <rect x="0" y="8" width="2" height="2" />
    </svg>
  );
}

/**
 * The trail back up from this page: the front door, then each step down to the
 * page on screen, which is printed in cream and marked as the current page.
 */
export function Breadcrumbs({ items, className, guard }: BreadcrumbsProps) {
  if (items.length < 2) return null;

  return (
    <nav aria-label="Breadcrumb" className={cn("min-w-0 text-ink-faint", className)}>
      <ol className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((item, index) => {
          const current = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="flex min-w-0 items-center gap-x-2">
              {index > 0 ? <CrumbMark /> : null}
              {current || !item.to ? (
                <span
                  aria-current={current ? "page" : undefined}
                  className="min-w-0 text-[13px] font-bold uppercase tracking-[0.08em] text-foreground"
                >
                  {item.label}
                </span>
              ) : (
                <Link
                  to={item.to}
                  onClick={(event) => {
                    if (guard && !guard()) event.preventDefault();
                  }}
                  className={LINK}
                >
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
