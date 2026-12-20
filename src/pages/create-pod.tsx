import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { Hint } from "@/components/hint";
import { PodNameField } from "@/components/pod-name-field";
import { LoadingPanel, ErrorPanel } from "@/components/status-panels";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { refreshAccountSummary } from "@/lib/account-summary";
import { clearCreateDraft, readCreateDraft, writeCreateDraft } from "@/lib/create-draft";
import { inviteLink, saveInviteKey, saveOwnerKey } from "@/lib/owner-key";
import { podPath } from "@/lib/pod-view";
import { playTap } from "@/lib/sound";
import { useDocumentTitle } from "@/lib/use-document-title";
import { cn } from "@/lib/utils";
import {
  LIMITS,
  type CreatePodResponse,
} from "@shared/api";
import { podNameHalvesProblem, podNameHalves } from "@shared/pod-name";

type Step = 1 | 2 | 3;

/** A name on the roster as it is typed, before the pod exists. */
type DraftPlayer = {
  key: string;
  name: string;
};

const STEPS: { step: Step; label: string }[] = [
  { step: 1, label: "The pod" },
  { step: 2, label: "Players" },
  { step: 3, label: "Invite" },
];

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";
const SMALL_ACTION =
  "min-h-10 border-2 border-border px-2 text-[13px] font-bold uppercase tracking-[0.06em] text-ink-soft hover:border-foreground hover:text-foreground disabled:opacity-40";

type FormErrors = {
  name?: string;
  tagline?: string;
  players?: string;
  form?: string;
};

export function CreatePodPage() {
  const navigate = useNavigate();

  // A pod made in this tab whose links were not yet sent on: shown again, so the visitor finds them.
  const [restoredDraft] = useState(() => readCreateDraft());
  const [step, setStep] = useState<Step>(restoredDraft ? 3 : 1);
  const [name, setName] = useState(restoredDraft?.pod.name ?? "");
  const [tagline, setTagline] = useState(restoredDraft?.pod.tagline ?? "");
  const [isPrivate, setIsPrivate] = useState(restoredDraft?.pod.isPrivate ?? false);
  const [errors, setErrors] = useState<FormErrors>({});

  const [draftPlayers, setDraftPlayers] = useState<DraftPlayer[]>([]);
  /** The one roster name the creator claims as their own, by its key. */
  const [myPlayerKey, setMyPlayerKey] = useState<string | null>(null);
  const [newPlayerName, setNewPlayerName] = useState("");
  const [playerError, setPlayerError] = useState<string | null>(null);

  const [attempt, setAttempt] = useState(0);
  const createGuard = useRef<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<CreatePodResponse | null>(restoredDraft);
  const [createError, setCreateError] = useState<string | null>(null);

  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  useDocumentTitle("Create a pod · MTGPod");

  // A restored pod keeps its keys in this browser, whatever became of the storage since.
  useEffect(() => {
    if (!restoredDraft) return;
    saveOwnerKey(restoredDraft.pod.name, restoredDraft.ownerToken);
    saveInviteKey(restoredDraft.pod.name, restoredDraft.inviteToken);
  }, [restoredDraft]);

  useEffect(() => {
    if (step !== 3 || created) return;
    if (createGuard.current === attempt) return;
    createGuard.current = attempt;

    setCreating(true);
    setCreateError(null);
    setErrors((current) => ({ ...current, form: undefined }));

    const myPlayerIndex = draftPlayers.findIndex((player) => player.key === myPlayerKey);

    api
      .createPod({
        name,
        tagline: tagline.trim() ? tagline.trim() : null,
        isPrivate,
        players: draftPlayers.map((player) => ({
          name: player.name,
          commanderCardId: null,
        })),
        claimedPlayerIndex: myPlayerIndex === -1 ? null : myPlayerIndex,
      })
      .then((response) => {
        setCreated(response);
        // This browser owns the pod from now on, and can always rebuild its invite link.
        saveOwnerKey(response.pod.name, response.ownerToken);
        saveInviteKey(response.pod.name, response.inviteToken);
        // The top bar's list of the account's pods is read again, so the new pod is in it at once.
        void refreshAccountSummary();
        // The links are also kept for this tab, in case the visitor leaves before sending them on.
        writeCreateDraft(response);
      })
      .catch((error: unknown) => {
        if (!isApiRequestError(error)) {
          setCreateError(messageForError(error));
          return;
        }

        const fields = error.fields;
        const entries = Object.entries(fields);
        if (entries.length === 0) {
          setCreateError(messageForError(error));
          return;
        }

        const playerErrors = entries
          .filter(([path]) => path.startsWith("players[") || path === "claimedPlayerIndex")
          .map(([, message]) => message);
        setErrors((current) => ({
          ...current,
          name: fields.name,
          tagline: fields.tagline,
          players: playerErrors[0] ?? fields.players,
        }));
        setCreateError(entries[0]?.[1] ?? messageForError(error));
      })
      .finally(() => setCreating(false));
  }, [step, attempt, created, name, tagline, isPrivate, draftPlayers, myPlayerKey]);

  function validateStepOne(): boolean {
    const found: FormErrors = {};
    const halves = podNameHalves(name);
    if (!halves.name.trim() && !halves.id.trim()) found.name = "Give the pod a name.";
    else {
      const problem = podNameHalvesProblem(halves.name, halves.id);
      if (problem) found.name = problem;
    }
    if (tagline.trim().length > LIMITS.podTagline) found.tagline = `Keep the tagline to ${LIMITS.podTagline} characters.`;
    setErrors(found);
    return Object.keys(found).length === 0;
  }

  function validateStepTwo(): boolean {
    const found: FormErrors = {};
    if (draftPlayers.length > LIMITS.playersPerPod) {
      found.players = `A pod holds at most ${LIMITS.playersPerPod} players.`;
    }
    setErrors(found);
    return Object.keys(found).length === 0;
  }

  function goToPlayers() {
    if (!validateStepOne()) return;
    setStep(2);
  }

  function createPod() {
    if (!validateStepOne()) {
      setStep(1);
      return;
    }
    if (!validateStepTwo()) return;
    setErrors({});
    setStep(3);
    setAttempt((current) => current + 1);
  }

  function addDraftPlayer() {
    const trimmed = newPlayerName.trim();
    if (!trimmed) {
      setPlayerError("Type a name first.");
      return;
    }
    if (trimmed.length > LIMITS.playerName) {
      setPlayerError(`Keep the name to ${LIMITS.playerName} characters.`);
      return;
    }
    if (draftPlayers.length >= LIMITS.playersPerPod) {
      setPlayerError(`A pod holds at most ${LIMITS.playersPerPod} players.`);
      return;
    }
    if (draftPlayers.some((player) => player.name.toLowerCase() === trimmed.toLowerCase())) {
      setPlayerError("That name is already on the roster.");
      return;
    }

    setDraftPlayers((current) => [...current, { key: crypto.randomUUID(), name: trimmed }]);
    setNewPlayerName("");
    setPlayerError(null);
  }

  function handleAddPlayerSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    addDraftPlayer();
  }

  /** Claims a name for the creator, or gives it back; one name at most is theirs. */
  function toggleMyPlayer(key: string) {
    setMyPlayerKey((current) => (current === key ? null : key));
  }

  function removeDraftPlayer(key: string) {
    setDraftPlayers((current) => current.filter((player) => player.key !== key));
    setMyPlayerKey((current) => (current === key ? null : current));
  }

  const inviteHref = created ? inviteLink(created.pod.name, created.inviteToken) : "";

  async function copyInviteLink() {
    try {
      await navigator.clipboard.writeText(inviteHref);
      setCopied(true);
      setCopyError(null);
      playTap();
    } catch {
      setCopied(false);
      setCopyError("The browser would not copy for you. Select the link and copy it by hand.");
    }
  }

  function goToPod() {
    if (!created) return;
    // The keys are kept by this browser; the tab's recovery copy is no longer needed.
    clearCreateDraft();
    navigate(podPath(created.pod.name));
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader />

      <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Create a pod" }]} className="mb-4" />
        <h1 className="font-display text-4xl leading-none md:text-5xl">Create a pod</h1>

        <ol aria-label="Steps" className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1 border-y-2 border-border py-2.5">
          {STEPS.map((entry) => (
            <li
              key={entry.step}
              aria-current={step === entry.step ? "step" : undefined}
              className={cn(
                "text-[13px] font-bold uppercase tracking-[0.08em]",
                step === entry.step ? "text-foreground" : "text-ink-faint",
              )}
            >
              <span aria-hidden="true" className="mr-1.5">
                {entry.step}
              </span>
              <span className="sr-only">Step {entry.step}: </span>
              {entry.label}
            </li>
          ))}
        </ol>

        {step === 1 ? (
          <section aria-labelledby="step-pod-heading" className="mt-6 space-y-6">
            <h2 id="step-pod-heading" className="font-display text-3xl leading-none">
              Name the pod
            </h2>

            <PodNameField
              id="pod-name"
              value={name}
              error={errors.name}
              autoFocus
              onChange={(value) => {
                setName(value);
                setErrors((current) => ({ ...current, name: undefined, form: undefined }));
              }}
            />

            <div className="space-y-2">
              <label htmlFor="pod-tagline" className={LABEL}>
                Tagline <span className="font-normal normal-case tracking-normal text-ink-faint">(optional)</span>
              </label>
              <input
                id="pod-tagline"
                type="text"
                value={tagline}
                maxLength={LIMITS.podTagline}
                onChange={(event) => {
                  setTagline(event.target.value);
                  setErrors((current) => ({ ...current, tagline: undefined, form: undefined }));
                }}
                aria-invalid={Boolean(errors.tagline)}
                aria-describedby={errors.tagline ? "pod-tagline-error" : undefined}
                className={cn(FIELD, errors.tagline && "border-destructive")}
                placeholder="We’re actually low bracket three"
              />
              {errors.tagline ? (
                <p id="pod-tagline-error" className={FIELD_ERROR}>
                  {errors.tagline}
                </p>
              ) : null}
            </div>

            <fieldset className="space-y-2">
              <legend className={LABEL}>Who can see the games?</legend>
              <div className="space-y-2">
                <label className="flex min-h-11 cursor-pointer items-start gap-3 border-2 border-border p-3 has-[:checked]:border-gold has-[:checked]:bg-gold/10">
                  <input
                    type="radio"
                    name="privacy"
                    className="pixel-check mt-0.5"
                    checked={!isPrivate}
                    onChange={() => setIsPrivate(false)}
                  />
                  <span className="min-w-0 text-base leading-snug">
                    <span className="font-bold uppercase tracking-wide">Public</span>
                    <span className="mt-0.5 block text-[15px] text-ink-soft">
                      Anyone with the pod link can see the games, standings and statistics.
                    </span>
                  </span>
                </label>
                <label className="flex min-h-11 cursor-pointer items-start gap-3 border-2 border-border p-3 has-[:checked]:border-gold has-[:checked]:bg-gold/10">
                  <input
                    type="radio"
                    name="privacy"
                    className="pixel-check mt-0.5"
                    checked={isPrivate}
                    onChange={() => setIsPrivate(true)}
                  />
                  <span className="min-w-0 text-base leading-snug">
                    <span className="font-bold uppercase tracking-wide">Private</span>
                    <span className="mt-0.5 block text-[15px] text-ink-soft">
                      Only you and the pod's members see the games. Standings, top commanders and pairings stay public.
                    </span>
                  </span>
                </label>
              </div>
            </fieldset>

            {errors.form ? (
              <p role="alert" className={FIELD_ERROR}>
                {errors.form}
              </p>
            ) : null}

            <div className="flex flex-wrap justify-end gap-3 border-t-2 border-border pt-5">
              <Button variant="pixel" size="lg" className="h-11 px-5 md:h-10" onClick={goToPlayers}>
                Next: players
              </Button>
            </div>
          </section>
        ) : null}

        {step === 2 ? (
          <section aria-labelledby="step-players-heading" className="mt-6 space-y-6">
            <h2 id="step-players-heading" className="font-display text-3xl leading-none">
              Who plays in this pod?
            </h2>

            <form onSubmit={handleAddPlayerSubmit} noValidate className="space-y-2">
              <label htmlFor="new-player" className={LABEL}>
                Add a player by name
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="new-player"
                  type="text"
                  value={newPlayerName}
                  maxLength={LIMITS.playerName}
                  onChange={(event) => {
                    setNewPlayerName(event.target.value);
                    setPlayerError(null);
                  }}
                  aria-invalid={Boolean(playerError)}
                  aria-describedby={playerError ? "new-player-error" : undefined}
                  className={cn(FIELD, "min-w-0 flex-1", playerError && "border-destructive")}
                  placeholder="Name"
                />
                <Button type="submit" variant="pixel-outline" size="lg" className="h-11 px-5 md:h-10">
                  Add player
                </Button>
              </div>
              {playerError ? (
                <p id="new-player-error" role="alert" className={FIELD_ERROR}>
                  {playerError}
                </p>
              ) : (
                <p className="text-[13px] leading-snug text-ink-faint">
                  {draftPlayers.length} of {LIMITS.playersPerPod} players added.
                </p>
              )}
            </form>

            {draftPlayers.length === 0 ? (
              <div className="border-2 border-border p-4">
                <h3 className="font-display text-2xl leading-none">No players yet</h3>
                <p className="mt-2 text-[15px] text-ink-soft">Add the names of the people you play with.</p>
              </div>
            ) : (
              <ul aria-label="Players in this pod" className="border-t-2 border-foreground">
                {draftPlayers.map((player) => {
                  const mine = player.key === myPlayerKey;
                  return (
                    <li
                      key={player.key}
                      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b-2 border-border py-3"
                    >
                      <span className="min-w-0 break-words text-base font-bold uppercase tracking-wide">{player.name}</span>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          aria-pressed={mine}
                          onClick={() => toggleMyPlayer(player.key)}
                          className={cn(
                            SMALL_ACTION,
                            // A claimed name is a chosen option: the gold frame and its tint.
                            mine && "border-gold bg-gold/10 text-foreground hover:border-gold",
                          )}
                        >
                          {mine ? "Me" : "Claim"}
                          <span className="sr-only">
                            {" "}
                            {player.name}
                            {mine ? " is your name" : " as your name"}
                          </span>
                        </button>
                        <button type="button" onClick={() => removeDraftPlayer(player.key)} className={SMALL_ACTION}>
                          Remove<span className="sr-only"> {player.name}</span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {errors.players ? (
              <p role="alert" className={FIELD_ERROR}>
                {errors.players}
              </p>
            ) : null}

            <div className="flex flex-wrap justify-between gap-3 border-t-2 border-border pt-5">
              <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button variant="pixel" size="lg" className="h-11 px-5 md:h-10" onClick={createPod}>
                Create the pod
              </Button>
            </div>
          </section>
        ) : null}

        {step === 3 ? (
          <section aria-labelledby="step-link-heading" className="mt-6 space-y-5">
            <h2 id="step-link-heading" className="font-display text-3xl leading-none">
              Invite your pod
            </h2>

            {creating ? <LoadingPanel label="Creating the pod" note="Writing the roster and its keys." /> : null}

            {!creating && createError && !created ? (
              <>
                <ErrorPanel
                  title="The pod was not created"
                  message={createError}
                  onRetry={() => setAttempt((current) => current + 1)}
                />
                <div className="flex flex-wrap justify-start gap-3">
                  <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" onClick={() => setStep(2)}>
                    Back to players
                  </Button>
                  <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" onClick={() => setStep(1)}>
                    Back to the name
                  </Button>
                </div>
              </>
            ) : null}

            {created ? (
              <>
                <div className="border-2 border-foreground p-4">
                  <Hint
                    label="About the invite link"
                    className={LABEL}
                    content="Send this link to the people you play with. Everyone who opens it can record games, and can claim a roster name once they have an account. You can copy the link again from the pod’s settings."
                  >
                    Invite link
                  </Hint>
                  <textarea
                    readOnly
                    rows={3}
                    aria-label="Invite link"
                    value={inviteHref}
                    onFocus={(event) => event.currentTarget.select()}
                    className="mt-2 block w-full resize-none break-all border-2 border-border bg-background px-2 py-2 text-[15px] leading-snug text-foreground"
                  />
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <Button
                      variant="pixel-outline"
                      size="lg"
                      className="h-11 px-4 md:h-10"
                      onClick={() => void copyInviteLink()}
                    >
                      {copied ? "Copied" : "Copy link"}
                    </Button>
                    <p role="status" className={cn("text-[13px] text-ink-faint", !copied && "sr-only")}>
                      {copied ? "Invite link copied." : ""}
                    </p>
                  </div>
                </div>

                {copyError ? (
                  <p role="alert" className={FIELD_ERROR}>
                    {copyError}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center justify-end gap-3 border-t-2 border-border pt-5">
                  <Button variant="pixel" size="lg" className="h-11 px-5 md:h-10" onClick={goToPod}>
                    Go to my pod
                  </Button>
                </div>
              </>
            ) : null}
          </section>
        ) : null}
      </main>

      <SiteFooter>
        <p>MTGPod · A pod belongs to its creator, and everyone they invite can record games.</p>
      </SiteFooter>
    </div>
  );
}
