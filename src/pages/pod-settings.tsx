import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { PlayerSettingsRow } from "@/components/player-settings-row";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { ErrorPanel, LoadingPanel, MissingScreen } from "@/components/status-panels";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { forgetOwnerKey, ownerLink, readOwnerKey } from "@/lib/owner-key";
import {
  hasPodDetailsErrors,
  canRemovePlayer,
  mapPodDetailsErrors,
  playedPlayerIds,
  podDetailsChanged,
  podDetailsFromPod,
  podDetailsRequest,
  validatePodDetails,
  type PodDetailsErrors,
  type PodDetailsValues,
} from "@/lib/pod-settings";
import { podPath } from "@/lib/pod-view";
import { useDocumentTitle } from "@/lib/use-document-title";
import { cn } from "@/lib/utils";
import { LIMITS, type CommanderCard, type PlayerSummary, type PodSummary } from "@shared/api";

type SettingsStatus = "loading" | "ready" | "error" | "notFound" | "denied";
type PlayedStatus = "loading" | "ready" | "error";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";

export function PodSettingsPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "";
  const navigate = useNavigate();
  const [ownerKey] = useState(() => (slug ? readOwnerKey(slug) : null));

  const [status, setStatus] = useState<SettingsStatus>("loading");
  const [pageError, setPageError] = useState("");
  const [reload, setReload] = useState(0);

  const [pod, setPod] = useState<PodSummary | null>(null);
  const [players, setPlayers] = useState<PlayerSummary[]>([]);
  const [played, setPlayed] = useState<ReadonlySet<string>>(new Set());
  const [playedStatus, setPlayedStatus] = useState<PlayedStatus>("loading");

  const [details, setDetails] = useState<PodDetailsValues>({ name: "", tagline: "", isPrivate: false });
  const [detailsErrors, setDetailsErrors] = useState<PodDetailsErrors>({});
  const [savingDetails, setSavingDetails] = useState(false);
  const [detailsSaved, setDetailsSaved] = useState(false);

  const [removingPlayer, setRemovingPlayer] = useState<PlayerSummary | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [renameNotice, setRenameNotice] = useState<{ playerId: string; message: string } | null>(null);
  const [renameFocusId, setRenameFocusId] = useState<string | null>(null);

  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const [forgetOpen, setForgetOpen] = useState(false);

  useDocumentTitle(pod ? `${pod.name} · Settings · MTGPod` : "Pod settings · MTGPod");

  const handleRenameFocusDone = useCallback(() => setRenameFocusId(null), []);

  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();
    setStatus("loading");
    setPageError("");
    setDetailsErrors({});
    setDetailsSaved(false);

    (async () => {
      try {
        const [podResponse, access] = await Promise.all([
          api.getPod(slug, ownerKey, controller.signal),
          api.getAccess(slug, ownerKey, controller.signal),
        ]);
        if (controller.signal.aborted) return;

        setPod(podResponse.pod);
        setDetails(podDetailsFromPod(podResponse.pod));

        if (!access.isOwner) {
          setStatus("denied");
          return;
        }

        const playersResponse = await api.getPlayers(slug, ownerKey, controller.signal);
        if (controller.signal.aborted) return;
        setPlayers(playersResponse.players);
        setStatus("ready");
        setPlayedStatus("loading");

        const results = await Promise.allSettled(
          podResponse.pod.seasonIds.map((seasonId) =>
            api.getStats(slug, seasonId, ownerKey, controller.signal),
          ),
        );
        if (controller.signal.aborted) return;

        if (results.some((result) => result.status === "rejected")) {
          setPlayed(new Set());
          setPlayedStatus("error");
        } else {
          const stats = results.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
          setPlayed(playedPlayerIds(stats));
          setPlayedStatus("ready");
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        if (isApiRequestError(error) && error.code === "not_found") {
          setStatus("notFound");
          return;
        }
        if (
          isApiRequestError(error) &&
          (error.code === "not_owner" || error.code === "owner_key_required")
        ) {
          setStatus("denied");
          return;
        }
        setPageError(messageForError(error));
        setStatus("error");
      }
    })();

    return () => controller.abort();
  }, [slug, ownerKey, reload]);

  async function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ownerKey || !pod || savingDetails) return;

    const found = validatePodDetails(details);
    if (hasPodDetailsErrors(found)) {
      setDetailsErrors(found);
      return;
    }
    if (!podDetailsChanged(details, pod)) return;

    setDetailsErrors({});
    setDetailsSaved(false);
    setSavingDetails(true);
    try {
      const response = await api.updatePod(slug, podDetailsRequest(details), ownerKey);
      setPod(response.pod);
      setDetails(podDetailsFromPod(response.pod));
      setDetailsSaved(true);
    } catch (error) {
      if (isApiRequestError(error) && Object.keys(error.fields).length > 0) {
        setDetailsErrors(mapPodDetailsErrors(error.fields));
      } else {
        setDetailsErrors({ form: messageForError(error) });
      }
    } finally {
      setSavingDetails(false);
    }
  }

  async function renamePlayer(player: PlayerSummary, name: string) {
    if (!ownerKey) throw new Error("This browser does not hold this pod's owner key.");
    const response = await api.updatePlayer(slug, player.id, { name: name.trim() }, ownerKey);
    setPlayers((current) => current.map((entry) => (entry.id === player.id ? response.player : entry)));
    setRenameNotice((current) => (current?.playerId === player.id ? null : current));
  }

  async function changeCommander(player: PlayerSummary, commander: CommanderCard | null) {
    if (!ownerKey) throw new Error("This browser does not hold this pod's owner key.");
    const response = await api.updatePlayer(
      slug,
      player.id,
      { commanderCardId: commander?.id ?? null },
      ownerKey,
    );
    setPlayers((current) => current.map((entry) => (entry.id === player.id ? response.player : entry)));
  }

  function askRemove(player: PlayerSummary) {
    setRemoveError(null);
    setRemovingPlayer(player);
  }

  async function confirmRemove() {
    if (!ownerKey || !removingPlayer) return;
    const player = removingPlayer;
    setRemoving(true);
    setRemoveError(null);
    try {
      await api.deletePlayer(slug, player.id, ownerKey);
      setPlayers((current) => current.filter((entry) => entry.id !== player.id));
      setRenameNotice((current) => (current?.playerId === player.id ? null : current));
      setRemovingPlayer(null);
    } catch (error) {
      const refused =
        isApiRequestError(error) && (error.status === 409 || error.code === "conflict");
      if (refused) {
        setRemovingPlayer(null);
        // The page's season check was stale: remember this player as played so
        // the Remove action does not stay on offer.
        setPlayed((current) => new Set([...current, player.id]));
        setRenameNotice({ playerId: player.id, message: messageForError(error) });
        // Let the confirmation dialog finish closing and restoring focus first.
        window.setTimeout(() => setRenameFocusId(player.id), 100);
      } else {
        setRemoveError(messageForError(error));
      }
    } finally {
      setRemoving(false);
    }
  }

  async function copyOwnerLink() {
    if (!ownerKey) return;
    try {
      await navigator.clipboard.writeText(ownerLink(slug, ownerKey));
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  }

  function forgetKey() {
    forgetOwnerKey(slug);
    setForgetOpen(false);
    navigate(podPath(slug));
  }

  const backToPod = (
    <Button variant="pixel-outline" size="lg" className="h-11 px-3 md:h-10" asChild>
      <Link to={podPath(slug)}>Back to pod</Link>
    </Button>
  );

  if (status === "notFound") {
    return (
      <MissingScreen>
        <p>
          Nothing lives at <span className="break-all text-foreground">{slug}</span>. Check the pod link you were given,
          or start a pod of your own.
        </p>
      </MissingScreen>
    );
  }

  if (status === "loading" || (status === "error" && !pod)) {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader action={backToPod} />
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6">
          {status === "error" ? (
            <ErrorPanel title="The settings did not load" message={pageError} onRetry={() => setReload((n) => n + 1)} />
          ) : (
            <LoadingPanel label="Loading the settings" note="Reading the pod, its roster and its seasons." />
          )}
        </main>
      </div>
    );
  }

  if (status === "error" || !pod) {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader action={backToPod} />
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6">
          <ErrorPanel title="The settings did not load" message={pageError} onRetry={() => setReload((n) => n + 1)} />
        </main>
      </div>
    );
  }

  if (status === "denied") {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader action={backToPod} />
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
          <h1 className="font-display text-4xl leading-none md:text-5xl">Pod settings</h1>
          <div className="mt-5 border-2 border-border p-5">
            <h2 className="font-display text-2xl leading-none md:text-3xl">
              Only the owner can change these settings
            </h2>
            <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">
              The settings for {pod.name} belong to whoever holds its owner link. You can still look at the standings,
              the games and the statistics.
            </p>
            <Button variant="pixel" size="lg" className="mt-4 h-11 px-4 md:h-10" asChild>
              <Link to={podPath(slug)}>Back to the pod</Link>
            </Button>
          </div>
        </main>
        <SiteFooter>
          <p>MTGPod · Settings are kept by the pod&rsquo;s owner.</p>
        </SiteFooter>
      </div>
    );
  }

  const detailsChanged = podDetailsChanged(details, pod);

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader action={backToPod} />

      <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <h1 className="font-display text-4xl leading-none md:text-5xl">Pod settings</h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-ink-soft">
          <span className="text-base font-bold uppercase tracking-wide text-foreground">{pod.name}</span>
          <span aria-hidden="true">·</span>
          <span>{pod.isPrivate ? "Private pod" : "Public pod"}</span>
        </p>

        <div className="mt-8 space-y-8">
          <section aria-labelledby="details-heading">
            <h2 id="details-heading" className="font-display text-3xl leading-none">
              Pod details
            </h2>
            <p className="mt-1.5 text-[15px] text-ink-soft">
              The name the high scores sit under, and who can see the games.
            </p>

            <form onSubmit={saveDetails} noValidate className="mt-4 space-y-5">
              <div className="space-y-2">
                <label htmlFor="settings-pod-name" className={LABEL}>
                  Pod name
                </label>
                <input
                  id="settings-pod-name"
                  type="text"
                  value={details.name}
                  maxLength={LIMITS.podName}
                  onChange={(event) => {
                    setDetails((current) => ({ ...current, name: event.target.value }));
                    setDetailsSaved(false);
                    setDetailsErrors((current) => ({ ...current, name: undefined, form: undefined }));
                  }}
                  aria-invalid={Boolean(detailsErrors.name)}
                  aria-describedby={detailsErrors.name ? "settings-pod-name-error" : undefined}
                  className={cn(FIELD, detailsErrors.name && "border-destructive")}
                />
                {detailsErrors.name ? (
                  <p id="settings-pod-name-error" className={FIELD_ERROR}>
                    {detailsErrors.name}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <label htmlFor="settings-pod-tagline" className={LABEL}>
                  Tagline <span className="font-normal normal-case tracking-normal text-ink-faint">(optional)</span>
                </label>
                <input
                  id="settings-pod-tagline"
                  type="text"
                  value={details.tagline}
                  maxLength={LIMITS.podTagline}
                  onChange={(event) => {
                    setDetails((current) => ({ ...current, tagline: event.target.value }));
                    setDetailsSaved(false);
                    setDetailsErrors((current) => ({ ...current, tagline: undefined, form: undefined }));
                  }}
                  aria-invalid={Boolean(detailsErrors.tagline)}
                  aria-describedby={detailsErrors.tagline ? "settings-pod-tagline-error" : undefined}
                  className={cn(FIELD, detailsErrors.tagline && "border-destructive")}
                  placeholder="Commander games, recorded by hand after play"
                />
                {detailsErrors.tagline ? (
                  <p id="settings-pod-tagline-error" className={FIELD_ERROR}>
                    {detailsErrors.tagline}
                  </p>
                ) : null}
              </div>

              <fieldset className="space-y-2">
                <legend className={LABEL}>Who can see the games?</legend>
                <div className="space-y-2">
                  <label className="flex min-h-11 cursor-pointer items-start gap-3 border-2 border-border p-3 has-[:checked]:border-gold has-[:checked]:bg-gold/10">
                    <input
                      type="radio"
                      name="settings-privacy"
                      className="pixel-check mt-0.5"
                      checked={!details.isPrivate}
                      onChange={() => {
                        setDetails((current) => ({ ...current, isPrivate: false }));
                        setDetailsSaved(false);
                        setDetailsErrors((current) => ({ ...current, form: undefined }));
                      }}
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
                      name="settings-privacy"
                      className="pixel-check mt-0.5"
                      checked={details.isPrivate}
                      onChange={() => {
                        setDetails((current) => ({ ...current, isPrivate: true }));
                        setDetailsSaved(false);
                        setDetailsErrors((current) => ({ ...current, form: undefined }));
                      }}
                    />
                    <span className="min-w-0 text-base leading-snug">
                      <span className="font-bold uppercase tracking-wide">Private</span>
                      <span className="mt-0.5 block text-[15px] text-ink-soft">
                        Only you see the games. Standings, top commanders and pairings stay public.
                      </span>
                    </span>
                  </label>
                </div>
              </fieldset>

              {detailsErrors.form ? (
                <p role="alert" className={FIELD_ERROR}>
                  {detailsErrors.form}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center justify-end gap-3 border-t-2 border-border pt-4">
                <p role="status" className="mr-auto text-[13px] text-ink-faint">
                  {detailsSaved ? "Pod details saved." : detailsChanged ? "Unsaved changes." : "Everything here is saved."}
                </p>
                <Button
                  type="submit"
                  variant="pixel"
                  size="lg"
                  className="h-11 px-4 md:h-10"
                  disabled={savingDetails || !detailsChanged}
                >
                  {savingDetails ? "Saving…" : "Save details"}
                </Button>
              </div>
            </form>
          </section>

          <section aria-labelledby="players-heading" className="border-t-2 border-border pt-8">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 id="players-heading" className="font-display text-3xl leading-none">
                Players
              </h2>
              <p className="text-[15px] text-ink-soft">
                {players.length} {players.length === 1 ? "player" : "players"} on the roster
              </p>
            </div>
            <p className="mt-1.5 text-[15px] text-ink-soft">
              Rename a player, change the commander they usually bring, or remove a name that has never played.
            </p>

            {playedStatus === "error" ? (
              <div className="mt-4 border-2 border-border p-3">
                <p className="text-[15px] text-ink-soft">
                  The seasons could not be checked, so removal is hidden. Nothing else here is blocked.
                </p>
                <Button
                  variant="pixel-outline"
                  size="lg"
                  className="mt-2 h-11 px-3 md:h-10"
                  onClick={() => setReload((current) => current + 1)}
                >
                  Check again
                </Button>
              </div>
            ) : null}

            {players.length === 0 ? (
              <p className="mt-4 border-t-2 border-foreground pt-4 text-[15px] text-ink-soft">
                No players on the roster yet. Add players from the pod page.
              </p>
            ) : (
              <ul aria-label="Players on this pod" className="mt-3 border-t-2 border-foreground">
                {players.map((player) => (
                  <PlayerSettingsRow
                    key={player.id}
                    player={player}
                    players={players}
                    hasGames={played.has(player.id)}
                    playedKnown={playedStatus === "ready"}
                    canRemove={canRemovePlayer(player.id, played, playedStatus === "ready")}
                    busy={removing && removingPlayer?.id === player.id}
                    renameFocus={renameFocusId === player.id}
                    renameNotice={renameNotice?.playerId === player.id ? renameNotice.message : null}
                    onRenameFocusDone={handleRenameFocusDone}
                    onRename={(name) => renamePlayer(player, name)}
                    onCommander={(commander) => changeCommander(player, commander)}
                    onRemove={() => askRemove(player)}
                  />
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="owner-link-heading" className="border-t-2 border-border pt-8">
            <h2 id="owner-link-heading" className="font-display text-3xl leading-none">
              Owner link
            </h2>
            <div className="mt-4 border-2 border-foreground p-4">
              <p className="text-base leading-relaxed">
                This link works like a password. Whoever has it can record games, add players and change these
                settings. Keep a copy somewhere you will find it.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Button
                  variant="pixel-outline"
                  size="lg"
                  className="h-11 px-4 md:h-10"
                  onClick={() => void copyOwnerLink()}
                >
                  {copyState === "copied" ? "Copied" : "Copy owner link"}
                </Button>
                <p role="status" className="text-[13px] text-ink-faint">
                  {copyState === "copied" ? "Owner link copied." : null}
                </p>
              </div>
              {copyState === "failed" ? (
                <div className="mt-3 space-y-1.5">
                  <p className="text-[13px] text-destructive">
                    The browser would not copy for you. Select the link and copy it by hand.
                  </p>
                  <textarea
                    readOnly
                    rows={3}
                    aria-label="Your owner link"
                    value={ownerLink(slug, ownerKey ?? "")}
                    onFocus={(event) => event.currentTarget.select()}
                    className="block w-full resize-none break-all border-2 border-border bg-background px-2 py-2 text-[15px] leading-snug text-ink-soft"
                  />
                </div>
              ) : null}
            </div>
          </section>

          <section aria-labelledby="device-heading" className="border-t-2 border-border pt-8">
            <h2 id="device-heading" className="font-display text-3xl leading-none">
              This browser
            </h2>
            <p className="mt-1.5 max-w-prose text-[15px] leading-relaxed text-ink-soft">
              This browser holds the pod&rsquo;s owner key. Forgetting it leaves the pod in place, but this device stops
              being its owner.
            </p>
            <Button
              variant="pixel-outline"
              size="lg"
              className="mt-3 h-11 px-4 md:h-10"
              onClick={() => setForgetOpen(true)}
            >
              Forget the owner key on this device
            </Button>
          </section>
        </div>
      </main>

      <SiteFooter>
        <p>MTGPod · {pod.name} · settings for the owner of this pod.</p>
      </SiteFooter>

      <ConfirmDialog
        open={removingPlayer !== null}
        title={removingPlayer ? `Remove ${removingPlayer.name}?` : "Remove this player?"}
        confirmLabel="Remove player"
        busyLabel="Removing…"
        busy={removing}
        error={removeError}
        onConfirm={() => void confirmRemove()}
        onCancel={() => {
          if (removing) return;
          setRemovingPlayer(null);
          setRemoveError(null);
        }}
      >
        {removingPlayer ? (
          <>
            <p>
              {removingPlayer.name} leaves the roster. They have no recorded games, so no game changes.
            </p>
            <p>This cannot be undone.</p>
          </>
        ) : null}
      </ConfirmDialog>

      <ConfirmDialog
        open={forgetOpen}
        title="Forget the owner key?"
        confirmLabel="Forget key"
        cancelLabel="Keep it"
        onConfirm={forgetKey}
        onCancel={() => setForgetOpen(false)}
      >
        <p>
          This browser will stop being {pod.name}&rsquo;s owner. You can still view the pod, but without the owner link
          you cannot record games or change these settings.
        </p>
        <p>Make sure the owner link is saved somewhere before you forget it.</p>
      </ConfirmDialog>
    </div>
  );
}
