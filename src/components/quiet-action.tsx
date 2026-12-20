import type { ButtonHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

const QUIET_ACTION =
  "min-h-10 border-2 border-border px-2 text-[13px] font-bold uppercase tracking-[0.06em] text-ink-soft hover:border-foreground hover:text-foreground focus-visible:border-foreground disabled:border-border disabled:text-ink-faint disabled:opacity-60 md:min-h-10";

type QuietActionProps = ButtonHTMLAttributes<HTMLButtonElement>;

/**
 * A quiet row action, such as Rename or Remove: a 13px uppercase Outline
 * button at 40px, in Soft Ink until it is hovered or focused. It stands in a
 * row beside the row's main control, and never in place of one.
 */
export function QuietAction({ className, type = "button", ...props }: QuietActionProps) {
  return <button type={type} className={cn(QUIET_ACTION, className)} {...props} />;
}
