/**
 * The choices pods and accounts make, as the administrator offers or
 * withdraws them on the Admin page. A choice that is switched off leaves the
 * pickers, but a pod or an account keeps one it already has, so the pickers
 * still show that one. The choice every pod or card starts with stays
 * offered, and its switch cannot be turned off.
 */
import { useState } from "react";

import { SceneThumbnail } from "@/components/pod-banner";
import { SectionHeading } from "@/components/section-heading";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { skinSwatch, bodyLabel, hairLabel, skinLabel } from "@/lib/pixel/avatar";
import { ACCENT_APPEARANCE, PATTERN_LABELS } from "@/lib/pod-skin";
import { rememberSite, useSite } from "@/lib/site";
import { playSaveChime } from "@/lib/sound";
import { cn } from "@/lib/utils";
import {
  BANNER_SCENES,
  CARD_BODIES,
  CARD_HAIRS,
  CARD_SKINS,
  POD_ACCENTS,
  POD_PATTERNS,
  type BannerScene,
  type CardBody,
  type CardHair,
  type CardSkin,
  type PodAccent,
  type PodPattern,
} from "@shared/api";
import {
  SITE_CHOICE_LISTS,
  SWITCHABLE_TROPHIES,
  siteOptionsOf,
  type SiteChoiceList,
  type SiteOptions,
  type SiteSwitches,
} from "@shared/site";
import { SCENES_BY_ID } from "@/lib/banner/scenes";

const CHECK = "flex min-h-11 cursor-pointer items-center gap-3 border-2 border-border p-3 has-[:checked]:border-gold has-[:checked]:bg-gold/10";

/** The name of a choice, as its own picker shows it. */
const NAME: Record<SiteChoiceList["key"], (value: string) => string> = {
  accents: (value) => ACCENT_APPEARANCE[value as PodAccent].label,
  patterns: (value) => PATTERN_LABELS[value as PodPattern],
  places: (value) => SCENES_BY_ID.get(value as BannerScene)?.label ?? value,
  bodies: (value) => bodyLabel(value as CardBody),
  hairs: (value) => hairLabel(value as CardHair),
  skins: (value) => skinLabel(value as CardSkin),
};

/** A small picture of a choice, where the app has one. */
function Preview({ list, value }: { list: SiteChoiceList["key"]; value: string }) {
  if (list === "accents") {
    return (
      <span
        aria-hidden="true"
        className="block size-7 shrink-0 border-2 border-border"
        style={{ backgroundColor: ACCENT_APPEARANCE[value as PodAccent].color }}
      />
    );
  }
  if (list === "places") return <SceneThumbnail scene={value as BannerScene} />;
  if (list === "skins") {
    const swatch = skinSwatch(value as CardSkin);
    return (
      <span aria-hidden="true" className="grid size-7 shrink-0 grid-cols-2 grid-rows-2 overflow-hidden border-2 border-border">
        <span style={{ backgroundColor: swatch.skin }} />
        <span style={{ backgroundColor: swatch.shade }} />
        <span style={{ backgroundColor: swatch.shade }} />
        <span style={{ backgroundColor: swatch.skin }} />
      </span>
    );
  }
  return null;
}

function sameSwitches(first: SiteSwitches, second: SiteSwitches): boolean {
  return (Object.keys(first) as (keyof SiteSwitches)[]).every((key) => {
    const a = [...first[key]].sort().join("|");
    const b = [...second[key]].sort().join("|");
    return a === b;
  });
}

export function ChoicesSection() {
  const { site } = useSite();
  /** The saved switches, worked back out from what the site offers. */
  const saved = switchesOfOptions(site.options);
  const [draft, setDraft] = useState<SiteSwitches | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("");

  const current = draft ?? saved;
  const changed = !sameSwitches(current, saved);

  function toggle(list: keyof SiteSwitches, choice: string) {
    const off = current[list] as string[];
    const next = off.includes(choice) ? off.filter((kept) => kept !== choice) : [...off, choice];
    setDraft({ ...current, [list]: next });
    setStatus("");
    setError((errors) => ({ ...errors, [list]: "" }));
  }

  async function save() {
    if (saving || !changed) return;

    setSaving(true);
    setError({});
    try {
      const answer = await api.updateSite({ switches: current });
      playSaveChime();
      rememberSite({ ...site, options: siteOptionsOf(answer.switches) });
      setDraft(null);
      setStatus("Saved. The pickers follow this now.");
    } catch (caught) {
      if (isApiRequestError(caught)) {
        setError(
          Object.fromEntries(
            Object.entries(caught.fields).map(([field, message]) => [field.replace(/^switches\./, ""), message]),
          ),
        );
      } else {
        setError({ form: messageForError(caught) });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="admin-choices-heading" className="mt-10 border-t-2 border-border pt-8">
      <SectionHeading id="admin-choices-heading">Choices</SectionHeading>
      <p className="mt-4 max-w-prose text-[15px] leading-relaxed text-ink-soft">
        What pods and accounts may choose. A switched-off choice leaves the pickers, but a pod or an account keeps one
        it already has. Nothing new is added here: every choice is part of the app.
      </p>

      {SITE_CHOICE_LISTS.map((list) => {
        const off = current[list.key] as string[];
        return (
          <fieldset key={list.key} className="mt-6" aria-describedby={`admin-choices-${list.key}-note`}>
            <legend className="font-display text-2xl leading-none md:text-3xl">{list.label}</legend>
            <p id={`admin-choices-${list.key}-note`} className="mt-1 text-[15px] leading-snug text-ink-soft">
              {list.where}
            </p>
            {error[list.key] ? (
              <p role="alert" className="mt-2 border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive">
                {error[list.key]}
              </p>
            ) : null}
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {list.choices.map((choice) => {
                const isDefault = choice === list.defaultChoice;
                return (
                  <label key={choice} className={cn(CHECK, isDefault && "cursor-default")}>
                    <input
                      type="checkbox"
                      checked={!off.includes(choice)}
                      disabled={isDefault}
                      onChange={() => toggle(list.key, choice)}
                    />
                    <Preview list={list.key} value={choice} />
                    <span className="min-w-0">
                      <span className="block text-[15px] font-bold text-foreground">{NAME[list.key](choice)}</span>
                      {isDefault ? <span className="block text-[13px] text-ink-faint">Where every pod or card starts</span> : null}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        );
      })}

      <fieldset className="mt-8" aria-describedby="admin-choices-trophies-note">
        <legend className="font-display text-2xl leading-none md:text-3xl">Trophies</legend>
        <p id="admin-choices-trophies-note" className="mt-1 max-w-prose text-[15px] leading-snug text-ink-soft">
          A switched-off trophy is no longer awarded. The ones already earned stay on the shelves and keep their points.
          The trophies that are not built yet cannot be switched.
        </p>
        {error.trophies ? (
          <p role="alert" className="mt-2 border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive">
            {error.trophies}
          </p>
        ) : null}
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {SWITCHABLE_TROPHIES.map((trophy) => (
            <li key={trophy.id}>
              <label className={CHECK}>
                <input
                  type="checkbox"
                  checked={!current.trophies.includes(trophy.id)}
                  onChange={() => toggle("trophies", trophy.id)}
                />
                <span className="min-w-0">
                  <span className="block text-[15px] font-bold text-foreground">{trophy.name}</span>
                  <span className="block text-[13px] leading-snug text-ink-soft">{trophy.blurb}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t-2 border-border pt-4">
        <p className="text-[13px] leading-snug text-ink-soft" aria-live="polite">
          {status || (changed ? "Not saved yet" : "These are the choices every picker follows.")}
        </p>
        <Button type="button" variant="pixel" size="lg" className="h-11 px-4 md:h-10" disabled={saving || !changed} onClick={() => void save()}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>
      {error.form ? (
        <p role="alert" className="mt-2 border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive">
          {error.form}
        </p>
      ) : null}
    </section>
  );
}

/** The switches that would leave exactly these choices offered. */
function switchesOfOptions(options: SiteOptions): SiteSwitches {
  const off = <T extends string>(all: readonly T[], offered: readonly T[]): T[] => all.filter((choice) => !offered.includes(choice));
  return {
    accents: off(POD_ACCENTS, options.accents),
    patterns: off(POD_PATTERNS, options.patterns),
    places: off(BANNER_SCENES, options.places),
    bodies: off(CARD_BODIES, options.bodies),
    hairs: off(CARD_HAIRS, options.hairs),
    skins: off(CARD_SKINS, options.skins),
    trophies: off(
      SWITCHABLE_TROPHIES.map((trophy) => trophy.id),
      options.trophies,
    ),
  };
}
