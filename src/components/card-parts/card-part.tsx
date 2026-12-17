import type { ReactNode } from "react";

import { BANNER_LABEL } from "@/components/banner-choices";

/**
 * One part of a player card on the creation tool: a named group of choices
 * with a sentence under them. Each part stands alone, so a new part is a new
 * row and nothing else on the tool changes.
 */
export function CardPart({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className={BANNER_LABEL}>{label}</legend>
      <div className="mt-2">{children}</div>
      {note ? <p className="mt-2 text-[13px] leading-snug text-ink-faint">{note}</p> : null}
    </fieldset>
  );
}
