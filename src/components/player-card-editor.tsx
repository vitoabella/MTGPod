import { useEffect, useId, useState, type FormEvent } from "react";

import { AccountIdFields } from "@/components/account-id-fields";
import { ArtPicker } from "@/components/card-parts/art-picker";
import { BodyPicker } from "@/components/card-parts/body-picker";
import { CardPart } from "@/components/card-parts/card-part";
import { ColorPicker } from "@/components/card-parts/color-picker";
import { FlavorField } from "@/components/card-parts/flavor-field";
import { HairPicker } from "@/components/card-parts/hair-picker";
import { SkinPicker } from "@/components/card-parts/skin-picker";
import { Glyph } from "@/components/pixel-glyph";
import { PlayerCard, cardScaleFor } from "@/components/player-card";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { useElementWidth } from "@/lib/pixel/use-element-width";
import { levelFor } from "@shared/level";
import { playSaveChime, playTap } from "@/lib/sound";
import { useSite } from "@/lib/site";
import { characterOf, randomCharacter, sameCard } from "@/lib/player-card-parts";
import { profilePlayerCard } from "@/lib/player-card-view";
import { cn } from "@/lib/utils";
import type {
  AccountIdentity,
  MeResponse,
  PlayerCard as PlayerCardData,
  PodAccent,
  SessionUser,
} from "@shared/api";
import { DEFAULT_PLAYER_CARD } from "@shared/api";
import {
  accountIdFor,
  displayNameProblem,
  hashtagForDisplay,
  hashtagForStorage,
  typedHashtagProblem,
} from "@shared/account-name";

type SaveStatus = "idle" | "saving" | "saved" | "error";

type PlayerCardEditorProps = {
  profile: MeResponse;
  /** The accent the card is previewed in: the look the page is dressed in. */
  accent: PodAccent;
  /** The card the account has just saved, for the page to keep. */
  onSaved: (card: PlayerCardData) => void;
  /** New names, as soon as they are saved, so the page and the header keep up. */
  onIdentitySaved: (identity: AccountIdentity, user: SessionUser) => void;
  /** Closes the editor: Save and Cancel both leave it. */
  onClose: () => void;
};

const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";

/**
 * The player card tool on My profile: the account's card beside the parts it
 * is built from and the two names that make its ID. Every choice redraws the
 * card at once; nothing is saved until Save is pressed, and Randomize rolls a
 * new body, hair and skin without touching the rest.
 */
export function PlayerCardEditor({
  profile,
  accent,
  onSaved,
  onIdentitySaved,
  onClose,
}: PlayerCardEditorProps) {
  const flavorId = useId();
  const [previewRef, previewWidth] = useElementWidth<HTMLDivElement>();
  const [draft, setDraft] = useState<PlayerCardData>(profile.card);
  // What the site offers, so a roll lands only on a body, hair style and skin that can be saved.
  const { site } = useSite();
  const [displayName, setDisplayName] = useState(profile.identity?.displayName ?? profile.user.name);
  // The hashtag name is typed and shown with spaces; it is kept without them.
  const [hashtag, setHashtag] = useState(profile.identity ? hashtagForDisplay(profile.identity.hashtag) : "");
  const [nameError, setNameError] = useState("");
  const [hashtagError, setHashtagError] = useState("");
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [flavorError, setFlavorError] = useState("");
  const [formError, setFormError] = useState("");

  const saved = profile.card;
  const cardChanged = !sameCard(draft, saved);
  const identityChanged =
    displayName.trim() !== (profile.identity?.displayName ?? profile.user.name) ||
    hashtagForStorage(hashtag) !== (profile.identity?.hashtag ?? "");
  const changed = cardChanged || identityChanged;

  // A card saved on the page replaces the draft, so the two never drift apart.
  useEffect(() => {
    setDraft(profile.card);
  }, [profile.card]);

  useEffect(() => {
    if (status !== "saved") return;
    const timer = window.setTimeout(() => setStatus("idle"), 2500);
    return () => window.clearTimeout(timer);
  }, [status]);

  function patch(change: Partial<PlayerCardData>) {
    setDraft((current) => ({ ...current, ...change }));
    settled();
  }

  /** A change worked out from the card at the moment it lands, so two quick presses never lose one of them. */
  function patchWith(change: (current: PlayerCardData) => Partial<PlayerCardData>) {
    setDraft((current) => ({ ...current, ...change(current) }));
    settled();
  }

  /** A change puts the card back to unsaved, and clears what a refused save said about it. */
  function settled() {
    setStatus((current) => (current === "saved" ? "idle" : current));
    setFlavorError("");
  }

  function randomize() {
    patch(randomCharacter(characterOf(draft), site.options));
    playTap();
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "saving" || !changed) return;

    const foundName = displayNameProblem(displayName);
    const foundHashtag = typedHashtagProblem(hashtag);
    if (foundName || foundHashtag) {
      setNameError(foundName ?? "");
      setHashtagError(foundHashtag ?? "");
      return;
    }

    setNameError("");
    setHashtagError("");
    setFlavorError("");
    setFormError("");
    setStatus("saving");

    try {
      // The names go first: a taken ID is refused here, before the card is
      // written, so a refused change leaves both names and card as they were.
      if (identityChanged) {
        const answer = await api.updateMyIdentity(displayName.trim(), hashtagForStorage(hashtag));
        onIdentitySaved(answer.identity, answer.user);
      }
      if (cardChanged) {
        const response = await api.updateMyCard(draft);
        onSaved(response.card);
      }
      setStatus("saved");
      playSaveChime();
      onClose();
    } catch (error) {
      if (isApiRequestError(error)) {
        setNameError(error.fields.displayName ?? "");
        setHashtagError(error.fields.hashtag ?? "");
        if (Object.keys(error.fields).length === 0) setFormError(messageForError(error));
      } else {
        setFormError(messageForError(error));
      }
      setStatus("idle");
    }
  }

  // The card shows the ID as the API will keep it, and prints it as it reads.
  const draftIdentity = {
    displayName: displayName.trim(),
    hashtag: hashtagForStorage(hashtag),
    accountId: accountIdFor(displayName, hashtagForStorage(hashtag)),
  };
  const view = profilePlayerCard(profile, draft, accent, draftIdentity);
  const level = levelFor(profile.experience);
  const statusLine =
    status === "saving"
      ? "Saving…"
      : changed
        ? "Unsaved changes."
        : !sameCard(saved, DEFAULT_PLAYER_CARD)
          ? "Everything here is saved."
          : "This is the default card. Change any part, then save it.";

  return (
    <div className="mt-4 grid gap-6 md:grid-cols-[20.5rem_minmax(0,1fr)] lg:gap-10">
      <div
        ref={previewRef}
        className={cn(
          "w-full max-w-82 min-w-0 justify-self-center md:sticky md:top-4 md:justify-self-start md:self-start",
          // A saved card flashes once, the way a standings row does, so the save is seen and not only read.
          status === "saved" && "motion-safe:animate-score-flash",
        )}
      >
        <PlayerCard
          view={view}
          scale={cardScaleFor(Math.min(previewWidth || 324, 324))}
          placeholder="Your flavor text prints here."
          className="mx-auto"
        />
      </div>

      <form onSubmit={save} noValidate className="min-w-0">
        <fieldset disabled={status === "saving"} className="space-y-7 disabled:opacity-70">
          <section aria-labelledby="card-account-heading" className="space-y-4">
            <h3 id="card-account-heading" className="font-display text-2xl leading-none md:text-3xl">
              Your account ID
            </h3>
            <AccountIdFields
              idPrefix="profile"
              displayName={displayName}
              hashtag={hashtag}
              displayNameError={nameError || undefined}
              hashtagError={hashtagError || undefined}
              onDisplayNameChange={(value) => {
                setDisplayName(value);
                setNameError("");
                setFormError("");
              }}
              onHashtagChange={(value) => {
                setHashtag(value);
                setHashtagError("");
                setFormError("");
              }}
            />
          </section>

          <section aria-labelledby="card-character-heading" className="space-y-5">
            <h3 id="card-character-heading" className="font-display text-2xl leading-none md:text-3xl">
              Character
            </h3>
            <CardPart label="Body" note="The build your character stands on.">
              <BodyPicker character={characterOf(draft)} accent={accent} onChange={(body) => patch({ body })} />
            </CardPart>
            <CardPart label="Hair">
              <HairPicker character={characterOf(draft)} accent={accent} onChange={(hair) => patch({ hair })} />
            </CardPart>
            <CardPart label="Skin">
              <SkinPicker skin={draft.skin} onChange={(skin) => patch({ skin })} />
            </CardPart>
          </section>

          <CardPart label="Art" note="The place your character stands in on the card.">
            <ArtPicker art={draft.art} onChange={(art) => patch({ art })} />
          </CardPart>

          <CardPart
            label="Mana colors"
            note={`Your level is the generic mana, so the card costs ${level} plus the colors you choose. Pick none for a colorless card.`}
          >
            <ColorPicker
              colors={draft.colors}
              onChange={(update) => patchWith((current) => ({ colors: update(current.colors) }))}
            />
          </CardPart>

          <CardPart label="Flavor text" note="One line for the text box, in your own words.">
            <FlavorField
              id={flavorId}
              value={draft.flavor ?? ""}
              error={flavorError || undefined}
              onChange={(flavor) => patch({ flavor: flavor.trim() ? flavor : null })}
            />
          </CardPart>
        </fieldset>

        {formError ? (
          <p role="alert" className={cn(FIELD_ERROR, "mt-4")}>
            {formError}
          </p>
        ) : null}

        <p role="status" className="mt-6 border-t-2 border-border pt-4 text-[13px] text-ink-faint">
          {statusLine}
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-end gap-3">
          <Button
            type="button"
            variant="pixel-outline"
            size="lg"
            className="h-11 px-3 md:h-10"
            onClick={randomize}
            disabled={status === "saving"}
          >
            <Glyph name="dice" />
            Randomize
          </Button>
          <Button
            type="button"
            variant="pixel-outline"
            size="lg"
            className="h-11 px-4 md:h-10"
            onClick={onClose}
            disabled={status === "saving"}
          >
            Cancel
          </Button>
          <Button type="submit" variant="pixel-accent" size="lg" className="h-11 px-4 md:h-10" disabled={status === "saving" || !changed}>
            {status === "saving" ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>
    </div>
  );
}
