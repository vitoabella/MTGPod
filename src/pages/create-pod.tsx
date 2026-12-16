import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { CommanderSearch } from "@/components/commander-search";
import { CommanderLabel } from "@/components/commander-label";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { LoadingPanel, ErrorPanel } from "@/components/status-panels";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import {
  clearCreateDraft,
  readCreateDraft,
  stepThreeGuard,
  writeCreateDraft,
} from "@/lib/create-draft";
import { ownerLink } from "@/lib/owner-key";
import { podPath } from "@/lib/pod-view";
import { playTap } from "@/lib/sound";
import { useDocumentTitle } from "@/lib/use-document-title";
import { cn } from "@/lib/utils";
import {
  LIMITS,
  type CommanderCard,
  type CreatePodResponse,
} from "@shared/api";

type Step = 1 | 2 | 3;

type DraftPlayer = {
  key: string;
  name: string;
  commander: CommanderCard | null;
};

const STEPS: { step: Step; label: string }[] = [
  { step: 1, label: "The pod" },
  { step: 2, label: "Players" },
  { step: 3, label: "The link" },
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

  // A pod made in this tab whose owner link was never confirmed saved.
  const [restoredDraft] = useState(() => readCreateDraft());
  const [step, setStep] = useState<Step>(restoredDraft ? 3 : 1);
  const [name, setName] = useState(restoredDraft?.pod.name ?? "");
  const [tagline, setTagline] = useState(restoredDraft?.pod.tagline ?? "");
  const [isPrivate, setIsPrivate] = useState(restoredDraft?.pod.isPrivate ?? false);
  const [errors, setErrors] = useState<FormErrors>({});

  const [draftPlayers, setDraftPlayers] = useState<DraftPlayer[]>([]);
  const [newPlayerName, setNewPlayerName] = useState("");
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [openCommanderFor, setOpenCommanderFor] = useState<string | null>(null);

  const [attempt, setAttempt] = useState(0);
  const createGuard = useRef<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<CreatePodResponse | null>(restoredDraft);
  const [createError, setCreateError] = useState<string | null>(null);

  const [savedLink, setSavedLink] = useState(false);
  const [copied, setCopied] = useState<"owner" | "share" | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [backBlocked, setBackBlocked] = useState(false);

  useDocumentTitle("Create a pod · MTGPod");

  const guard = stepThreeGuard(created !== null, savedLink, creating);
  const mustKeepLink = guard.keepOnStep;

  useEffect(() => {
    if (step !== 3 || created) return;
    if (createGuard.current === attempt) return;
    createGuard.current = attempt;

    setCreating(true);
    setCreateError(null);
    setErrors((current) => ({ ...current, form: undefined }));

    api
      .createPod({
        name: name.trim(),
        tagline: tagline.trim() ? tagline.trim() : null,
        isPrivate,
        players: draftPlayers.map((player) => ({
          name: player.name,
          commanderCardId: player.commander?.id ?? null,
        })),
      })
      .then((response) => {
        setCreated(response);
        // The link must survive a refresh or a Back that gets past the guards.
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
          .filter(([path]) => path.startsWith("players["))
          .map(([path, message]) => {
            const index = Number(/^players\[(\d+)\]/.exec(path)?.[1] ?? NaN);
            const player = Number.isInteger(index) ? draftPlayers[index] : undefined;
            return player ? `${player.name}: ${message}` : message;
          });
        setErrors((current) => ({
          ...current,
          name: fields.name,
          tagline: fields.tagline,
          players: playerErrors[0] ?? fields.players,
        }));
        setCreateError(entries[0]?.[1] ?? messageForError(error));
      })
      .finally(() => setCreating(false));
  }, [step, attempt, created, name, tagline, isPrivate, draftPlayers]);

  useEffect(() => {
    if (!guard.warnOnUnload) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [guard.warnOnUnload]);

  // The declarative router cannot block a pop. A same-address entry absorbs the
  // Back press and is put back, keeping the visitor on the link step.
  useEffect(() => {
    if (!guard.keepOnStep) return;
    const guardState = () => ({ ...(window.history.state ?? {}), mtgpodCreateStep: 3 });
    window.history.pushState(guardState(), "", window.location.href);
    const onPop = () => {
      window.history.pushState(guardState(), "", window.location.href);
      setBackBlocked(true);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [guard.keepOnStep]);

  useEffect(() => {
    if (!guard.keepOnStep) setBackBlocked(false);
  }, [guard.keepOnStep]);

  function validateStepOne(): boolean {
    const found: FormErrors = {};
    const trimmedName = name.trim();
    if (!trimmedName) found.name = "Give the pod a name.";
    else if (trimmedName.length > LIMITS.podName) found.name = `Keep the name to ${LIMITS.podName} characters.`;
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

    setDraftPlayers((current) => [...current, { key: crypto.randomUUID(), name: trimmed, commander: null }]);
    setNewPlayerName("");
    setPlayerError(null);
  }

  function handleAddPlayerSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    addDraftPlayer();
  }

  function movePlayer(index: number, offset: -1 | 1) {
    setDraftPlayers((current) => {
      const target = index + offset;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      const [player] = next.splice(index, 1);
      if (!player) return current;
      next.splice(target, 0, player);
      return next;
    });
  }

  function setPlayerCommander(key: string, commander: CommanderCard | null) {
    setDraftPlayers((current) => current.map((player) => (player.key === key ? { ...player, commander } : player)));
  }

  const ownerHref = created ? ownerLink(created.pod.slug, created.ownerToken) : "";
  const shareHref = created ? `${window.location.origin}${podPath(created.pod.slug)}` : "";

  async function copyText(value: string, which: "owner" | "share") {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(which);
      setCopyError(null);
      playTap();
    } catch {
      setCopied(null);
      setCopyError("The browser would not copy for you. Select the link and copy it by hand.");
    }
  }

  function goToPod() {
    if (!created || !savedLink) return;
    // The key is kept by the pod page from the fragment; the tab's recovery copy
    // is no longer needed once the visitor is on their way.
    clearCreateDraft();
    navigate(`${podPath(created.pod.slug)}#owner=${encodeURIComponent(created.ownerToken)}`, { replace: true });
  }

  function guardHome(): boolean {
    if (!creating && !mustKeepLink) return true;
    setLeaveOpen(true);
    return false;
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader homeGuard={guardHome} />

      <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Create a pod" }]} className="mb-4" guard={guardHome} />
        <h1 className="font-display text-4xl leading-none md:text-5xl">Create a pod</h1>
        <p className="mt-2 text-[15px] text-ink-soft">
          Three short steps. The last one shows the only copy of your owner link.
        </p>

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
            <div>
              <h2 id="step-pod-heading" className="font-display text-3xl leading-none">
                Name the pod
              </h2>
              <p className="mt-1.5 text-[15px] text-ink-soft">This is the name the leaderboard sits under.</p>
            </div>

            <div className="space-y-2">
              <label htmlFor="pod-name" className={LABEL}>
                Pod name
              </label>
              <input
                id="pod-name"
                type="text"
                value={name}
                maxLength={LIMITS.podName}
                onChange={(event) => {
                  setName(event.target.value);
                  setErrors((current) => ({ ...current, name: undefined, form: undefined }));
                }}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "pod-name-error" : undefined}
                className={cn(FIELD, errors.name && "border-destructive")}
                placeholder="Thursday Night Pod"
              />
              {errors.name ? (
                <p id="pod-name-error" className={FIELD_ERROR}>
                  {errors.name}
                </p>
              ) : null}
            </div>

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
                placeholder="Commander games, recorded by hand after play"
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
            <div>
              <h2 id="step-players-heading" className="font-display text-3xl leading-none">
                Who plays in this pod?
              </h2>
              <p className="mt-1.5 text-[15px] text-ink-soft">
                Names only, no accounts. A pod can start with no players and add them later.
              </p>
            </div>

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
              ) : null}
              <p className="text-[13px] leading-snug text-ink-faint">
                {draftPlayers.length} of {LIMITS.playersPerPod} players added.
              </p>
            </form>

            {draftPlayers.length === 0 ? (
              <div className="border-2 border-border p-4">
                <h3 className="font-display text-2xl leading-none">No players yet</h3>
                <p className="mt-2 text-[15px] text-ink-soft">
                  A pod with no players still works. Add names now, or after you have the owner link.
                </p>
              </div>
            ) : (
              <ul aria-label="Players in this pod" className="border-t-2 border-foreground">
                {draftPlayers.map((player, index) => (
                  <li key={player.key} className="border-b-2 border-border py-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-x-3">
                      <span className="min-w-0 sm:flex-1">
                        <span className="block break-words text-base font-bold uppercase tracking-wide">
                          {player.name}
                        </span>
                        <span className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-ink-soft">
                          {player.commander ? (
                            <CommanderLabel
                              card={player.commander}
                              size={28}
                              showManaCost
                              className="min-w-0"
                              nameClassName="text-ink-soft"
                            />
                          ) : (
                            <span className="text-ink-faint">No commander yet</span>
                          )}
                        </span>
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          aria-expanded={openCommanderFor === player.key}
                          onClick={() =>
                            setOpenCommanderFor((current) => (current === player.key ? null : player.key))
                          }
                          className={SMALL_ACTION}
                        >
                          {player.commander ? "Change commander" : "Add commander"}
                        </button>
                        <button
                          type="button"
                          onClick={() => movePlayer(index, -1)}
                          disabled={index === 0}
                          className={SMALL_ACTION}
                        >
                          Up<span className="sr-only"> {player.name}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => movePlayer(index, 1)}
                          disabled={index === draftPlayers.length - 1}
                          className={SMALL_ACTION}
                        >
                          Down<span className="sr-only"> {player.name}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDraftPlayers((current) => current.filter((entry) => entry.key !== player.key))}
                          className={SMALL_ACTION}
                        >
                          Remove<span className="sr-only"> {player.name}</span>
                        </button>
                      </div>
                    </div>

                    {player.commander ? (
                      <button
                        type="button"
                        onClick={() => setPlayerCommander(player.key, null)}
                        className="mt-1 inline-flex min-h-10 items-center text-[13px] font-bold uppercase tracking-[0.06em] text-ink-faint underline underline-offset-4 hover:text-foreground"
                      >
                        Clear commander<span className="sr-only"> for {player.name}</span>
                      </button>
                    ) : null}

                    {openCommanderFor === player.key ? (
                      <div className="mt-3">
                        <CommanderSearch
                          id={`create-commander-${player.key}`}
                          label={`Commander for ${player.name}`}
                          autoFocus
                          onSelect={(card) => {
                            setPlayerCommander(player.key, card);
                            setOpenCommanderFor(null);
                          }}
                          hint="Optional. Pick the commander this player usually brings."
                        />
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}

            {errors.players ? <p className={FIELD_ERROR}>{errors.players}</p> : null}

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
            <div>
              <h2 id="step-link-heading" className="font-display text-3xl leading-none">
                Save your pod link
              </h2>
              <p className="mt-1.5 text-[15px] text-ink-soft">
                {created
                  ? `“${created.pod.name}” is made. This is the only time its owner link is shown.`
                  : creating
                    ? `Making “${name.trim()}” and setting the board. One moment.`
                    : createError
                      ? "Nothing was saved. Fix the details, then try again."
                      : "The pod could not be made yet."}
              </p>
            </div>

            {restoredDraft && created ? (
              <p className="border-2 border-border px-3 py-2 text-[15px] text-ink-soft">
                This tab still had the pod you made. Its owner link was not confirmed saved, so it is here again.
              </p>
            ) : null}

            {backBlocked && guard.keepOnStep ? (
              <p role="status" className="border-2 border-amber px-3 py-2 text-[15px] text-ink-soft">
                Back stays on this step until the owner link is saved. Copy the link, tick the confirmation, then open
                the pod.
              </p>
            ) : null}

            {creating ? <LoadingPanel label="Creating the pod" note="Writing the roster and the owner key." /> : null}

            {!creating && createError && !created ? (
              <ErrorPanel
                title="The pod was not created"
                message={createError}
                onRetry={() => setAttempt((current) => current + 1)}
              />
            ) : null}

            {!creating && createError && !created ? (
              <div className="flex flex-wrap justify-start gap-3">
                <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" onClick={() => setStep(2)}>
                  Back to players
                </Button>
                <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" onClick={() => setStep(1)}>
                  Back to the name
                </Button>
              </div>
            ) : null}

            {created ? (
              <>
                <div className="border-2 border-foreground p-4">
                  <p className={LABEL}>Owner link</p>
                  <textarea
                    readOnly
                    rows={3}
                    aria-label="Owner link"
                    value={ownerHref}
                    onFocus={(event) => event.currentTarget.select()}
                    className="mt-2 block w-full resize-none break-all border-2 border-border bg-background px-2 py-2 text-[15px] leading-snug text-foreground"
                  />
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <Button
                      variant="pixel-outline"
                      size="lg"
                      className="h-11 px-4 md:h-10"
                      onClick={() => void copyText(ownerHref, "owner")}
                    >
                      {copied === "owner" ? "Copied" : "Copy owner link"}
                    </Button>
                    <p className="text-[13px] text-ink-faint">Keep this one to yourself.</p>
                  </div>
                  <p role="status" className={cn("mt-2 text-[13px] text-ink-faint", copied !== "owner" && "sr-only")}>
                    {copied === "owner" ? "Owner link copied." : ""}
                  </p>
                </div>

                <div className="space-y-2 border-2 border-border p-4">
                  <p className="text-base leading-relaxed">
                    This link works like a password. Whoever has it can record games, add players and manage the pod.
                    It is not shown again, and it cannot be recovered if it is lost.
                  </p>
                  <p className="text-[15px] text-ink-soft">
                    Save it somewhere you will find it: a password manager, a note, or a message to yourself.
                  </p>
                </div>

                <div className="border-2 border-border p-4">
                  <p className={LABEL}>Share this link with your pod</p>
                  <input
                    readOnly
                    aria-label="Pod link"
                    value={shareHref}
                    onFocus={(event) => event.currentTarget.select()}
                    className="mt-2 h-11 w-full border-2 border-border bg-background px-2 text-[15px] text-ink-soft"
                  />
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <Button
                      variant="pixel-outline"
                      size="lg"
                      className="h-11 px-4 md:h-10"
                      onClick={() => void copyText(shareHref, "share")}
                    >
                      {copied === "share" ? "Copied" : "Copy pod link"}
                    </Button>
                    <p className="text-[13px] text-ink-faint">
                      {created.pod.isPrivate
                        ? "Players see standings and statistics; only you see the games."
                        : "Anyone with it can see the games, standings and statistics."}
                    </p>
                  </div>
                  <p role="status" className={cn("mt-2 text-[13px] text-ink-faint", copied !== "share" && "sr-only")}>
                    {copied === "share" ? "Pod link copied." : ""}
                  </p>
                </div>

                {copyError ? (
                  <p role="alert" className={FIELD_ERROR}>
                    {copyError}
                  </p>
                ) : null}

                <label className="flex min-h-11 cursor-pointer items-start gap-3 text-base">
                  <input
                    type="checkbox"
                    className="pixel-check mt-0.5"
                    checked={savedLink}
                    onChange={(event) => {
                      setSavedLink(event.target.checked);
                      if (event.target.checked) setBackBlocked(false);
                    }}
                  />
                  I have saved my pod link.
                </label>

                <div className="flex flex-wrap items-center justify-end gap-3 border-t-2 border-border pt-5">
                  <p className="mr-auto text-[13px] text-ink-faint">
                    {savedLink ? "The pod opens with the key already in this browser." : "Save the link to unlock the last step."}
                  </p>
                  <Button
                    variant="pixel"
                    size="lg"
                    className="h-11 px-5 md:h-10"
                    onClick={goToPod}
                    disabled={!guard.canGoToPod}
                  >
                    Go to my pod
                  </Button>
                </div>
              </>
            ) : null}
          </section>
        ) : null}
      </main>

      <SiteFooter>
        <p>MTGPod · No accounts. A pod belongs to whoever holds its owner link.</p>
      </SiteFooter>

      <ConfirmDialog
        open={leaveOpen}
        title={creating ? "Still making the pod" : "Leave without the owner link?"}
        confirmLabel="Leave anyway"
        cancelLabel="Stay"
        onConfirm={() => {
          setLeaveOpen(false);
          navigate("/");
        }}
        onCancel={() => setLeaveOpen(false)}
      >
        {creating ? (
          <p>The pod is still being created. Leaving now may lose its owner link before you ever see it.</p>
        ) : (
          <p>
            The owner link is the only way to record games and manage this pod. It is shown once and cannot be
            recovered.
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}
