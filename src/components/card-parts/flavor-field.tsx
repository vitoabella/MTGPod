import { FLAVOR_LIMIT } from "@/lib/player-card-parts";
import { cn } from "@/lib/utils";

const FIELD =
  "block w-full resize-none border-2 border-border bg-background px-2 py-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";

type FlavorFieldProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** Why the API refused the text, when it did. */
  error?: string;
};

/** The card's flavor text: a few lines with a count, kept to the length a card can print. */
export function FlavorField({ id, value, onChange, error }: FlavorFieldProps) {
  return (
    <div>
      <textarea
        id={id}
        rows={3}
        value={value}
        maxLength={FLAVOR_LIMIT}
        placeholder="A motto, a threat, a joke for the table"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error ${id}-count` : `${id}-count`}
        onChange={(event) => onChange(event.target.value)}
        className={cn(FIELD, error && "border-destructive")}
      />
      <p id={`${id}-count`} className="mt-1 text-right text-[13px] text-ink-faint">
        {value.length} / {FLAVOR_LIMIT}
      </p>
      {error ? (
        <p id={`${id}-error`} role="alert" className={FIELD_ERROR}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
