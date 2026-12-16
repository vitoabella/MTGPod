import { cn } from "@/lib/utils";

export const SCRYFALL_CREDIT = "Card images © Wizards of the Coast, LLC. Data provided by Scryfall.";

/**
 * The required line wherever card images appear, in the same screen as the
 * images. It is a block-level span rather than a paragraph, so it can sit inside
 * the square card that holds a commander's picture.
 */
export function ScryfallCredit({ className }: { className?: string }) {
  return <span className={cn("block text-[13px] leading-snug text-ink-faint", className)}>{SCRYFALL_CREDIT}</span>;
}
