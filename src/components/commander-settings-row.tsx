/**
 * One player in the "Commanders" section of the pod settings: their name with
 * its portrait, the commander they usually bring, the way to change it or
 * clear it, and the decks they keep. Commanders stand apart from the roster's
 * names and members, so both are chosen here and nowhere else on the page.
 */
import { useState } from "react";

import { CommanderLabel } from "@/components/commander-label";
import { CommanderSearch } from "@/components/commander-search";
import { PlayerDecksEditor } from "@/components/player-decks-editor";
import { PlayerFace } from "@/components/player-face";
import { QuietAction } from "@/components/quiet-action";
import { messageForError } from "@/lib/api";
import { resolveAccent } from "@/lib/pod-skin";
import type { CommanderCard, PlayerSummary, PodAccent } from "@shared/api";

const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";
const LABEL = "mr-2 text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";

type CommanderSettingsRowProps = {
  podName: string;
  player: PlayerSummary;
  podAccent: PodAccent;
  /** The pod's key, which lets this browser keep the roster's decks. */
  ownerKey?: string | null;
  /** Saves the usual commander, or clears it for null. */
  onChange: (commander: CommanderCard | null) => Promise<void>;
  /** The name as it stands after one of its decks changed. */
  onDecksChange: (player: PlayerSummary) => void;
};

export function CommanderSettingsRow({
  podName,
  player,
  podAccent,
  ownerKey = null,
  onChange,
  onDecksChange,
}: CommanderSettingsRowProps) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(commander: CommanderCard | null) {
    if (saving) return;
    setError(null);
    setSaving(true);
    try {
      await onChange(commander);
      setOpen(false);
    } catch (caught) {
      setError(messageForError(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className="border-b-2 border-border py-4">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-64 items-start gap-3">
          <PlayerFace player={player} accent={resolveAccent(player.accent, podAccent)} />
          <div className="min-w-0 pt-0.5">
            <p className="break-words text-base font-bold uppercase tracking-wide">{player.name}</p>
            <CommanderLabel
              card={player.commander}
              size={26}
              showPips
              className="mt-1"
              nameClassName="text-ink-soft"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <QuietAction
            aria-expanded={open}
            onClick={() => {
              setOpen((current) => !current);
              setError(null);
            }}
            disabled={saving}
          >
            {player.commander ? "Change commander" : "Add commander"}
            <span className="sr-only"> for {player.name}</span>
          </QuietAction>
          {player.commander ? (
            <QuietAction onClick={() => void change(null)} disabled={saving}>
              Clear commander<span className="sr-only"> for {player.name}</span>
            </QuietAction>
          ) : null}
        </div>
      </div>

      {open ? (
        <div className="mt-3">
          <CommanderSearch
            id={`settings-commander-${player.id}`}
            label={`Commander for ${player.name}`}
            autoFocus
            onSelect={(card) => void change(card)}
            hint="Optional. The commander this player usually brings."
          />
        </div>
      ) : null}

      {error ? (
        <p role="alert" className={`${FIELD_ERROR} mt-3`}>
          {error}
        </p>
      ) : null}

      {player.claimed ? (
        // A claimed name keeps the decks of the account behind it, on My profile; nobody sets them up here.
        <p className="mt-4 border-t-2 border-border pt-4 text-[15px] leading-snug text-ink-soft">
          <span className={LABEL}>{player.name}&rsquo;s decks</span>
          <span className="block">
            {player.decks.length === 0
              ? "No decks set up yet."
              : `${player.decks.map((deck) => deck.nickname ?? deck.commander.name).join(" · ")}.`}{" "}
            They are kept on the account&rsquo;s profile and offered in every pod.
          </span>
        </p>
      ) : (
        <PlayerDecksEditor
          className="mt-4 border-t-2 border-border pt-4"
          podName={podName}
          player={player}
          ownerKey={ownerKey}
          onChange={onDecksChange}
        />
      )}
    </li>
  );
}
