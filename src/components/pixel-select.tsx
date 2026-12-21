import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

export type PixelSelectOption = {
  value: string;
  label: string;
};

type PixelSelectProps = {
  /** The field's id, so a visible label can point at it. */
  id: string;
  value: string;
  options: readonly PixelSelectOption[];
  onChange: (value: string) => void;
  /** The visible label above the field. Without it, name the field with `ariaLabel`. */
  label?: string;
  ariaLabel?: string;
  /** Room over the list, as a Tailwind max-height class. */
  listClassName?: string;
  className?: string;
  /** Classes of the field itself, when it stands somewhere other than a form, such as a board's name bar. */
  fieldClassName?: string;
  disabled?: boolean;
};

const FIELD =
  "flex min-h-11 w-full items-center justify-between gap-2 border-2 border-border bg-background px-2 text-left text-base text-foreground hover:border-foreground focus-visible:border-foreground md:min-h-10";

/** A small stepped caret, drawn in whole pixels. It turns over when the list it opens stands open. */
export function PixelCaret({ open }: { open: boolean }) {
  return (
    <span aria-hidden="true" className={cn("flex shrink-0 flex-col items-center gap-[2px]", open && "rotate-180")}>
      <span className="h-[2px] w-[10px] bg-current" />
      <span className="h-[2px] w-[6px] bg-current" />
      <span className="h-[2px] w-[2px] bg-current" />
    </span>
  );
}

/**
 * The pod screen's dropdown: a square field and a square panel in place of the
 * browser's own list. It keeps the keyboard behavior of a native select: the
 * arrow keys, Home, End, typing to jump and Escape.
 */
export function PixelSelect({
  id,
  value,
  options,
  onChange,
  label,
  ariaLabel,
  listClassName = "max-h-64",
  className,
  fieldClassName,
  disabled = false,
}: PixelSelectProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const listId = `${id}-list`;
  const optionId = (index: number) => `${id}-option-${index}`;

  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(selectedIndex);

  const selected = options.find((option) => option.value === value) ?? options[0];

  // The highlighted choice is kept inside the list itself. `scrollIntoView`
  // would also move the window when the field stands in a held season bar,
  // whose painted place is far from its place in the page.
  useEffect(() => {
    if (!open) return;
    const list = listRef.current;
    const node = list?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    if (!list || !node) return;
    const listBox = list.getBoundingClientRect();
    const nodeBox = node.getBoundingClientRect();
    if (nodeBox.top < listBox.top) list.scrollTop += nodeBox.top - listBox.top;
    else if (nodeBox.bottom > listBox.bottom) list.scrollTop += nodeBox.bottom - listBox.bottom;
  }, [open, active]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function openList() {
    setActive(selectedIndex);
    setOpen(true);
  }

  function select(index: number) {
    const option = options[index];
    if (option) {
      onChange(option.value);
      setActive(index);
    }
    setOpen(false);
    // Returning focus must not scroll: on a held season bar the field's layout
    // position is far above the window even while it stands at the top.
    buttonRef.current?.focus({ preventScroll: true });
  }

  /** Typing jumps to the next choice whose label starts with the typed text. */
  function typeAhead(key: string, start: number) {
    const now = Date.now();
    const buffer = now - typed.current.at > 600 ? key : typed.current.text + key;
    typed.current = { text: buffer, at: now };
    const needle = buffer.toLowerCase();
    const count = options.length;
    for (let step = 1; step <= count; step += 1) {
      const index = (start + step) % count;
      if (options[index]?.label.toLowerCase().startsWith(needle)) {
        setActive(index);
        setOpen(true);
        return;
      }
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    const last = options.length - 1;

    if (!open) {
      switch (event.key) {
        case "ArrowDown":
        case "ArrowUp":
        case "Enter":
        case " ":
          event.preventDefault();
          openList();
          return;
        case "Escape":
          return;
        default:
          if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
            typeAhead(event.key, selectedIndex);
          }
          return;
      }
    }

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActive((current) => Math.min(last, current + 1));
        return;
      case "ArrowUp":
        event.preventDefault();
        setActive((current) => Math.max(0, current - 1));
        return;
      case "Home":
        event.preventDefault();
        setActive(0);
        return;
      case "End":
        event.preventDefault();
        setActive(last);
        return;
      case "Enter":
      case " ":
        event.preventDefault();
        select(active);
        return;
      case "Escape":
        event.preventDefault();
        setOpen(false);
        buttonRef.current?.focus({ preventScroll: true });
        return;
      case "Tab":
        setOpen(false);
        return;
      default:
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          typeAhead(event.key, active);
        }
    }
  }

  return (
    <div ref={wrapperRef} className={cn("relative min-w-0", className)}>
      {label ? (
        <label htmlFor={id} className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">
          {label}
        </label>
      ) : null}
      <button
        ref={buttonRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? optionId(active) : undefined}
        aria-label={label ? undefined : ariaLabel}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={handleKeyDown}
        onBlur={(event) => {
          if (!wrapperRef.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
        }}
        className={cn(FIELD, label && "mt-1", disabled && "opacity-50", !label && "justify-between", fieldClassName)}
      >
        <span id={`${id}-value`} className="min-w-0 truncate">
          {selected?.label ?? ""}
        </span>
        <PixelCaret open={open} />
      </button>

      {open ? (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-label={label ?? ariaLabel}
          className={cn(
            "absolute left-0 top-full z-30 mt-1 w-full min-w-[11rem] overflow-y-auto border-2 border-foreground bg-card py-1",
            listClassName,
          )}
        >
          {options.map((option, index) => {
            const chosen = option.value === value;
            const highlighted = index === active;
            return (
              <li
                key={option.value}
                id={optionId(index)}
                data-index={index}
                role="option"
                aria-selected={chosen}
                onPointerDown={(event) => {
                  event.preventDefault();
                  select(index);
                }}
                onPointerEnter={() => setActive(index)}
                className={cn(
                  "flex min-h-10 cursor-pointer items-center gap-2 px-2 text-base",
                  highlighted ? "bg-accent text-accent-foreground" : "text-foreground",
                  chosen && "border-2 border-gold",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn("h-3 w-1 shrink-0", highlighted ? "bg-[var(--pod-accent)]" : "bg-transparent")}
                />
                <span className="min-w-0 break-words">{option.label}</span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
