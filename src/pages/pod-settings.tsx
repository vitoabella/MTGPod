import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { AccentPicker, PatternPicker } from "@/components/pod-skin-picker";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { PlayerSettingsRow } from "@/components/player-settings-row";
import { SectionPill } from "@/components/section-pill";
import { LinkNameByAccountId } from "@/components/link-name-by-account-id";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { ErrorPanel, LoadingPanel, MissingScreen } from "@/components/status-panels";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { authHref } from "@/lib/auth-validation";
import { personalClaimLink } from "@/lib/claim-token";
import {
  POD_ROLES,
  addMemberEmailError,
  addMemberRefusal,
  canManageMember,
  memberManageNote,
  memberRefusal,
  roleDescription,
  roleLabel,
} from "@/lib/membership";
import { forgetOwnerKey, ownerLink, readOwnerKey } from "@/lib/owner-key";
import { LOCALITY_CHOICES, UNIVERSAL_TIME_LABEL, browserTimeZone, localityNote } from "@/lib/pod-locality";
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
import { publicProfilePathForPlayer } from "@/lib/player-links";
import { accentStyle, patternStyle, podSkinOf } from "@/lib/pod-skin";
import { playTap } from "@/lib/sound";
import { POD_SETTINGS_SECTIONS } from "@/lib/section-pill";
import { STANDINGS_NAME } from "@/lib/standings-view";
import { useDocumentTitle } from "@/lib/use-document-title";
import { cn } from "@/lib/utils";
import { accountIdForDisplay } from "@shared/account-name";
import {
  LIMITS,
  type CommanderCard,
  type PlayerSummary,
  type PodAccess,
  type PodMember,
  type PodRole,
  type PodSkin,
  type PodSummary,
} from "@shared/api";
import { DEFAULT_POD_TIME_ZONE, hasTimeZoneChoice, timeZoneLabel } from "@shared/time-zone";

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
  const [ownerKey, setOwnerKey] = useState(() => (slug ? readOwnerKey(slug) : null));

  const [status, setStatus] = useState<SettingsStatus>("loading");
  const [pageError, setPageError] = useState("");
  const [reload, setReload] = useState(0);

  const [pod, setPod] = useState<PodSummary | null>(null);
  const [access, setAccess] = useState<PodAccess | null>(null);
  const [players, setPlayers] = useState<PlayerSummary[]>([]);
  const [played, setPlayed] = useState<ReadonlySet<string>>(new Set());
  const [playedStatus, setPlayedStatus] = useState<PlayedStatus>("loading");

  const [members, setMembers] = useState<PodMember[]>([]);
  const [membersStatus, setMembersStatus] = useState<"loading" | "ready" | "error">("loading");
  const [membersError, setMembersError] = useState("");
  const [memberBusyId, setMemberBusyId] = useState<string | null>(null);
  const [memberMessage, setMemberMessage] = useState<string | null>(null);
  const [removingMember, setRemovingMember] = useState<PodMember | null>(null);
  const [removingMemberBusy, setRemovingMemberBusy] = useState(false);
  const [removingMemberError, setRemovingMemberError] = useState<string | null>(null);

  const [details, setDetails] = useState<PodDetailsValues>({
    name: "",
    tagline: "",
    isPrivate: false,
    timeZone: DEFAULT_POD_TIME_ZONE,
  });
  const [detailsErrors, setDetailsErrors] = useState<PodDetailsErrors>({});
  const [savingDetails, setSavingDetails] = useState(false);
  const [detailsSaved, setDetailsSaved] = useState(false);
  const [skin, setSkin] = useState<PodSkin>({ accent: "gold", pattern: "grid" });
  const [savingSkin, setSavingSkin] = useState(false);
  const [skinSaved, setSkinSaved] = useState(false);
  const [skinError, setSkinError] = useState<string | null>(null);

  const [removingPlayer, setRemovingPlayer] = useState<PlayerSummary | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [renameNotice, setRenameNotice] = useState<{ playerId: string; message: string } | null>(null);
  const [renameFocusId, setRenameFocusId] = useState<string | null>(null);

  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const [forgetOpen, setForgetOpen] = useState(false);

  const [claimLink, setClaimLink] = useState<{ playerId: string; url: string } | null>(null);
  const [claimBusyId, setClaimBusyId] = useState<string | null>(null);
  const [claimCopyState, setClaimCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const [claimError, setClaimError] = useState<{ playerId: string; message: string } | null>(null);
  const [unlinkingPlayer, setUnlinkingPlayer] = useState<PlayerSummary | null>(null);
  const [unlinking, setUnlinking] = useState(false);
  const [unlinkError, setUnlinkError] = useState<string | null>(null);

  const [attaching, setAttaching] = useState(false);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [attachNotice, setAttachNotice] = useState<string | null>(null);

  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [newMemberRole, setNewMemberRole] = useState<PodRole>("member");
  const [newMemberErrors, setNewMemberErrors] = useState<{ email?: string; form?: string }>({});
  const [addingMember, setAddingMember] = useState(false);
  const [memberAddedNotice, setMemberAddedNotice] = useState<string | null>(null);

  useDocumentTitle(pod ? `${pod.name} · Settings · MTGPod` : "Pod settings · MTGPod");

  const handleRenameFocusDone = useCallback(() => setRenameFocusId(null), []);

  // Read once: the clock this browser is set to does not change while the page is open.
  const browserZone = useMemo(() => browserTimeZone(), []);

  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();
    setStatus("loading");
    setPageError("");
    setDetailsErrors({});
    setDetailsSaved(false);
    setSkinSaved(false);
    setSkinError(null);
    setMembersStatus("loading");
    setMembersError("");
    setMemberMessage(null);
    setClaimLink(null);
    setClaimError(null);
    setClaimCopyState("idle");
    setUnlinkError(null);
    setAttachError(null);
    setNewMemberErrors({});
    setMemberAddedNotice(null);

    (async () => {
      try {
        const [podResponse, accessResponse] = await Promise.all([
          api.getPod(slug, ownerKey, controller.signal),
          api.getAccess(slug, ownerKey, controller.signal),
        ]);
        if (controller.signal.aborted) return;

        setPod(podResponse.pod);
        setAccess(accessResponse);
        setDetails(podDetailsFromPod(podResponse.pod));
        setSkin(podSkinOf(podResponse.pod));

        if (!accessResponse.isOwner) {
          setStatus("denied");
          return;
        }

        const playersResponse = await api.getPlayers(slug, ownerKey, controller.signal);
        if (controller.signal.aborted) return;
        setPlayers(playersResponse.players);
        setStatus("ready");
        setPlayedStatus("loading");

        try {
          const membersResponse = await api.getMembers(slug, ownerKey, controller.signal);
          if (controller.signal.aborted) return;
          setMembers(membersResponse.members);
          setMembersStatus("ready");
        } catch (error) {
          if (controller.signal.aborted) return;
          setMembersError(messageForError(error));
          setMembersStatus("error");
        }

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
          // A stale or foreign key: drop it and try again as the signed-in account.
          if (ownerKey) {
            forgetOwnerKey(slug);
            setOwnerKey(null);
            return;
          }
          setStatus("denied");
          return;
        }
        if (isApiRequestError(error) && error.code === "not_allowed") {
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
    if (!pod || savingDetails) return;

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

  async function saveSkin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pod || savingSkin) return;
    if (skin.accent === podSkinOf(pod).accent && skin.pattern === podSkinOf(pod).pattern) return;

    setSkinSaved(false);
    setSkinError(null);
    setSavingSkin(true);
    try {
      const response = await api.updatePodSkin(slug, skin, ownerKey);
      setPod(response.pod);
      setSkin(podSkinOf(response.pod));
      setSkinSaved(true);
      playTap();
    } catch (error) {
      setSkinError(messageForError(error));
    } finally {
      setSavingSkin(false);
    }
  }

  async function renamePlayer(player: PlayerSummary, name: string) {
    const response = await api.updatePlayer(slug, player.id, { name: name.trim() }, ownerKey);
    setPlayers((current) => current.map((entry) => (entry.id === player.id ? response.player : entry)));
    setMembers((current) =>
      current.map((member) =>
        member.player?.id === player.id ? { ...member, player: response.player } : member,
      ),
    );
    setRenameNotice((current) => (current?.playerId === player.id ? null : current));
  }

  async function changeCommander(player: PlayerSummary, commander: CommanderCard | null) {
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

  /** A name linked to an account by its ID, as the API answered: show it as claimed at once. */
  function accountIdLinked(player: PlayerSummary) {
    setPlayers((current) => current.map((entry) => (entry.id === player.id ? player : entry)));
    setMembers((current) =>
      current.map((member) => (member.player?.id === player.id ? { ...member, player } : member)),
    );
    setClaimLink((current) => (current?.playerId === player.id ? null : current));
  }

  async function confirmRemove() {
    if (!removingPlayer) return;
    const player = removingPlayer;
    setRemoving(true);
    setRemoveError(null);
    try {
      await api.deletePlayer(slug, player.id, ownerKey);
      setPlayers((current) => current.filter((entry) => entry.id !== player.id));
      setMembers((current) =>
        current.map((member) => (member.player?.id === player.id ? { ...member, player: null } : member)),
      );
      setClaimLink((current) => (current?.playerId === player.id ? null : current));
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
      playTap();
    } catch {
      setCopyState("failed");
    }
  }

  async function createPersonalLink(player: PlayerSummary) {
    if (claimBusyId) return;
    setClaimBusyId(player.id);
    setClaimError(null);
    setClaimCopyState("idle");
    try {
      const response = await api.createClaimLink(slug, player.id, ownerKey);
      const url = personalClaimLink(slug, player.id, response.claimToken);
      setPlayers((current) => current.map((entry) => (entry.id === player.id ? response.player : entry)));
      setClaimLink({ playerId: player.id, url });
      try {
        await navigator.clipboard.writeText(url);
        setClaimCopyState("copied");
        playTap();
      } catch {
        setClaimCopyState("failed");
      }
    } catch (error) {
      setClaimError({ playerId: player.id, message: messageForError(error) });
    } finally {
      setClaimBusyId(null);
    }
  }

  async function copyPersonalLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setClaimCopyState("copied");
      playTap();
    } catch {
      setClaimCopyState("failed");
    }
  }

  async function confirmUnlink() {
    if (!unlinkingPlayer) return;
    const playerId = unlinkingPlayer.id;
    setUnlinking(true);
    setUnlinkError(null);
    try {
      await api.deleteClaimLink(slug, playerId, ownerKey);
      setPlayers((current) =>
        current.map((entry) => (entry.id === playerId ? { ...entry, claimed: false } : entry)),
      );
      setMembers((current) =>
        current.map((member) => (member.player?.id === playerId ? { ...member, player: null } : member)),
      );
      setClaimLink((current) => (current?.playerId === playerId ? null : current));
      setUnlinkingPlayer(null);
    } catch (error) {
      setUnlinkError(memberRefusal(error));
    } finally {
      setUnlinking(false);
    }
  }

  async function attachAccount() {
    if (!ownerKey || attaching) return;
    setAttaching(true);
    setAttachError(null);
    setAttachNotice(null);
    try {
      await api.attachOwner(slug, ownerKey);
      setAttachNotice("This pod is attached to your account now.");
      setReload((current) => current + 1);
    } catch (error) {
      setAttachError(memberRefusal(error));
    } finally {
      setAttaching(false);
    }
  }

  async function changeMemberRole(member: PodMember, role: PodRole) {
    if (memberBusyId) return;
    setMemberBusyId(member.userId);
    setMemberMessage(null);
    try {
      await api.updateMemberRole(slug, member.userId, role, ownerKey);
      setMembers((current) =>
        current.map((entry) => (entry.userId === member.userId ? { ...entry, role } : entry)),
      );
    } catch (error) {
      setMemberMessage(memberRefusal(error));
    } finally {
      setMemberBusyId(null);
    }
  }

  async function confirmRemoveMember() {
    if (!removingMember) return;
    setRemovingMemberBusy(true);
    setRemovingMemberError(null);
    try {
      await api.removeMember(slug, removingMember.userId, ownerKey);
      setRemovingMember(null);
      // The member's claimed name, if any, may be unlinked too; read the page again.
      setReload((current) => current + 1);
    } catch (error) {
      setRemovingMemberError(memberRefusal(error));
    } finally {
      setRemovingMemberBusy(false);
    }
  }

  async function addMemberByEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (addingMember) return;

    const emailProblem = addMemberEmailError(newMemberEmail);
    if (emailProblem) {
      setNewMemberErrors({ email: emailProblem });
      return;
    }

    setNewMemberErrors({});
    setMemberAddedNotice(null);
    setAddingMember(true);
    try {
      const response = await api.addMember(
        slug,
        { email: newMemberEmail.trim(), role: newMemberRole },
        ownerKey,
      );
      setMembers((current) =>
        [...current.filter((member) => member.userId !== response.member.userId), response.member].sort((first, second) =>
          first.name.localeCompare(second.name),
        ),
      );
      setMembersStatus("ready");
      setMembersError("");
      setNewMemberEmail("");
      setNewMemberRole("member");
      setMemberAddedNotice(`${response.member.name} was added as ${roleLabel(response.member.role)}.`);
    } catch (error) {
      if (isApiRequestError(error) && error.fields.email) {
        setNewMemberErrors({ email: error.fields.email });
      } else {
        setNewMemberErrors({ form: addMemberRefusal(error) });
      }
    } finally {
      setAddingMember(false);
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
          <Breadcrumbs
            items={[{ label: "Home", to: "/" }, { label: pod.name, to: podPath(slug) }, { label: "Settings" }]}
            className="mb-4"
          />
          <h1 className="font-display text-4xl leading-none md:text-5xl">Pod settings</h1>
          <div className="mt-5 border-2 border-border p-5">
            <h2 className="font-display text-2xl leading-none md:text-3xl">
              Only the owner can change these settings
            </h2>
            <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">
              The settings for {pod.name} belong to its owner link and to any account that owns the pod. You can still
              look at the standings, the games and the statistics.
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
  const currentSkin = podSkinOf(pod);
  const skinChanged = skin.accent !== currentSkin.accent || skin.pattern !== currentSkin.pattern;
  // The offer to switch to this browser's clock stands only while it differs from the chosen locality.
  const browserLocalityOffered = browserZone !== null && browserZone !== details.timeZone;

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader action={backToPod} />

      <SectionPill sections={POD_SETTINGS_SECTIONS} accent={currentSkin.accent} />

      <main id="content" className="mx-auto w-full max-w-3xl flex-1 py-8 pl-4 pr-13 md:py-12 md:pl-6 md:pr-13 min-[840px]:pr-6">
        <Breadcrumbs
          items={[{ label: "Home", to: "/" }, { label: pod.name, to: podPath(slug) }, { label: "Settings" }]}
          className="mb-4"
        />
        <h1 className="font-display text-4xl leading-none md:text-5xl">Pod settings</h1>
        <p className="mt-2 text-[15px] text-ink-soft">
          {pod.isPrivate ? "This pod is private." : "This pod is public."}
        </p>
        {access?.hiddenFromBoard ? (
          <p role="status" className="mt-4 border-2 border-border p-3 text-[15px] leading-snug text-ink-soft">
            The site&rsquo;s administrator has hidden this pod from the Pods board. Its page, its games and its trophies
            are untouched, and it returns to the board when they show it again.
          </p>
        ) : null}

        <div className="mt-8 space-y-8">
          <section aria-labelledby="details-heading">
            <h2 id="details-heading" className="font-display text-3xl leading-none">
              Pod details
            </h2>
            <p className="mt-1.5 text-[15px] text-ink-soft">
              The name the leaderboard sits under, who can see the games, and where in the world the pod plays.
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
                        Only you and the pod's members see the games. Standings, top commanders and pairings stay public.
                      </span>
                    </span>
                  </label>
                </div>
              </fieldset>

              <div className="space-y-2">
                <label htmlFor="settings-pod-locality" className={LABEL}>
                  Locality
                </label>
                <select
                  id="settings-pod-locality"
                  value={details.timeZone}
                  onChange={(event) => {
                    setDetails((current) => ({ ...current, timeZone: event.target.value }));
                    setDetailsSaved(false);
                    setDetailsErrors((current) => ({ ...current, timeZone: undefined, form: undefined }));
                  }}
                  aria-invalid={Boolean(detailsErrors.timeZone)}
                  aria-describedby={
                    detailsErrors.timeZone
                      ? "settings-pod-locality-error"
                      : browserLocalityOffered
                        ? "settings-pod-locality-note settings-pod-locality-browser"
                        : "settings-pod-locality-note"
                  }
                  className={cn(
                    "h-11 w-full border-2 border-border bg-card px-2 text-base text-foreground focus-visible:border-foreground md:h-10",
                    detailsErrors.timeZone && "border-destructive",
                  )}
                >
                  <option value={DEFAULT_POD_TIME_ZONE}>{UNIVERSAL_TIME_LABEL} · GMT+00</option>
                  {/* A locality the tables do not know still shows as the pod's own, rather than as another place. */}
                  {hasTimeZoneChoice(details.timeZone) ? null : (
                    <option value={details.timeZone}>{details.timeZone}</option>
                  )}
                  {LOCALITY_CHOICES.map((choice) => (
                    <option key={choice.id} value={choice.id}>
                      {choice.label}
                    </option>
                  ))}
                </select>
                <p id="settings-pod-locality-note" className="text-[13px] leading-snug text-ink-faint">
                  {localityNote(details.timeZone)}
                </p>
                {browserLocalityOffered && browserZone ? (
                  <p id="settings-pod-locality-browser" className="text-[13px] leading-snug text-ink-faint">
                    This browser&rsquo;s time zone is {timeZoneLabel(browserZone)}.{" "}
                    <button
                      type="button"
                      className="font-bold text-foreground underline underline-offset-4"
                      onClick={() => {
                        setDetails((current) => ({ ...current, timeZone: browserZone }));
                        setDetailsSaved(false);
                        setDetailsErrors((current) => ({ ...current, timeZone: undefined, form: undefined }));
                      }}
                    >
                      Use this browser&rsquo;s time zone
                    </button>
                  </p>
                ) : null}
                {detailsErrors.timeZone ? (
                  <p id="settings-pod-locality-error" className={FIELD_ERROR}>
                    {detailsErrors.timeZone}
                  </p>
                ) : null}
              </div>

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

          <section aria-labelledby="look-heading" className="border-t-2 border-border pt-8">
            <h2 id="look-heading" className="font-display text-3xl leading-none">
              The look
            </h2>
            <p className="mt-1.5 text-[15px] text-ink-soft">
              Choose the accent and the quiet pattern behind the pod&rsquo;s page. Each choice shows its own preview.
            </p>

            <form onSubmit={saveSkin} style={accentStyle(skin.accent)} className="mt-4 space-y-5">
              <AccentPicker
                idPrefix="pod-accent"
                value={skin.accent}
                podAccent={skin.accent}
                onChange={(accent) => {
                  if (!accent) return;
                  setSkin((current) => ({ ...current, accent }));
                  setSkinSaved(false);
                }}
              />
              <PatternPicker
                value={skin.pattern}
                accent={skin.accent}
                onChange={(pattern) => {
                  setSkin((current) => ({ ...current, pattern }));
                  setSkinSaved(false);
                }}
              />

              <div
                aria-hidden="true"
                className="border-2 border-border bg-background p-4"
                style={{ ...accentStyle(skin.accent), ...patternStyle(skin.pattern) }}
              >
                <p className="font-display text-3xl leading-none text-[var(--pod-accent)]">{STANDINGS_NAME}</p>
                <p className="mt-1 text-[15px] text-ink-soft">Text stays in the cream and soft inks over every pattern.</p>
              </div>

              {skinError ? (
                <p role="alert" className={FIELD_ERROR}>
                  {skinError}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center justify-end gap-3 border-t-2 border-border pt-4">
                <p role="status" className="mr-auto text-[13px] text-ink-faint">
                  {skinSaved ? "The look is saved." : skinChanged ? "Unsaved look changes." : "This look is saved."}
                </p>
                <Button
                  type="submit"
                  variant="pixel-accent"
                  size="lg"
                  className="h-11 px-4 md:h-10"
                  disabled={savingSkin || !skinChanged}
                >
                  {savingSkin ? "Saving…" : "Save look"}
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

          <section aria-labelledby="claims-heading" className="border-t-2 border-border pt-8">
            <h2 id="claims-heading" className="font-display text-3xl leading-none">
              Claimed names
            </h2>
            <p className="mt-1.5 text-[15px] text-ink-soft">
              A personal link lets one account claim a roster name. Send it only to the person behind that name; it
              works like a password. The pod keeps only a hash of it. When you know the account's ID, you can link
              the name to it here instead.
            </p>
            <p className="mt-1 text-[13px] leading-snug text-ink-faint">
              A new link replaces the old one and is shown once, so copy it before you leave this page. To hand a
              claimed name to someone else, unlink it first.
            </p>

            {players.length === 0 ? (
              <p className="mt-4 border-t-2 border-foreground pt-4 text-[15px] text-ink-soft">
                No names to claim yet. Add players to the roster first.
              </p>
            ) : (
              <ul aria-label="Claimed names on this pod" className="mt-3 border-t-2 border-foreground">
                {players.map((player) => (
                  <li key={player.id} className="border-b-2 border-border py-3">
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                      <div className="min-w-0">
                        <p className="break-words text-base font-bold uppercase tracking-wide">{player.name}</p>
                        <p className="mt-0.5 text-[15px] text-ink-soft">
                          {player.claimed ? "Claimed by an account." : "Not claimed yet."}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="pixel-outline"
                          size="lg"
                          className="h-11 px-3 md:h-10"
                          onClick={() => void createPersonalLink(player)}
                          disabled={claimBusyId !== null}
                        >
                          {claimBusyId === player.id ? "Making link…" : "New personal link"}
                        </Button>
                        {player.claimed ? (
                          <Button
                            variant="pixel-outline"
                            size="lg"
                            className="h-11 px-3 md:h-10"
                            onClick={() => {
                              setUnlinkError(null);
                              setUnlinkingPlayer(player);
                            }}
                            disabled={claimBusyId !== null}
                          >
                            Unlink name
                          </Button>
                        ) : null}
                      </div>
                    </div>

                    {player.claimed ? null : (
                      <LinkNameByAccountId
                        slug={slug}
                        player={player}
                        ownerKey={ownerKey}
                        onLinked={accountIdLinked}
                      />
                    )}

                    {claimLink?.playerId === player.id ? (
                      <div className="mt-2 border-2 border-foreground p-3">
                        <p className="text-[15px] leading-relaxed">
                          This link is shown once. Send it only to {player.name}.
                        </p>
                        {claimCopyState === "copied" ? (
                          <p role="status" className="mt-1 text-[13px] text-ink-faint">
                            Copied. Paste it somewhere you can send it from.
                          </p>
                        ) : claimCopyState === "failed" ? (
                          <p className="mt-1 text-[13px] text-destructive">
                            The browser would not copy it. Select the link and copy it by hand.
                          </p>
                        ) : null}
                        <textarea
                          readOnly
                          rows={3}
                          aria-label={`Personal link for ${player.name}`}
                          value={claimLink.url}
                          onFocus={(event) => event.currentTarget.select()}
                          className="mt-1 block w-full resize-none break-all border-2 border-border bg-background px-2 py-2 text-[15px] leading-snug text-ink-soft"
                        />
                        <div className="mt-2 flex flex-wrap gap-2">
                          <Button
                            variant="pixel-outline"
                            size="lg"
                            className="h-11 px-3 md:h-10"
                            onClick={() => void copyPersonalLink(claimLink.url)}
                          >
                            Copy link
                          </Button>
                          <Button
                            variant="pixel-outline"
                            size="lg"
                            className="h-11 px-3 md:h-10"
                            onClick={() => {
                              setClaimLink(null);
                              setClaimCopyState("idle");
                            }}
                          >
                            Done
                          </Button>
                        </div>
                      </div>
                    ) : null}

                    {claimError?.playerId === player.id ? (
                      <p role="alert" className={cn(FIELD_ERROR, "mt-2")}>
                        {claimError.message}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="account-heading" className="border-t-2 border-border pt-8">
            <h2 id="account-heading" className="font-display text-3xl leading-none">
              Keep this pod safe
            </h2>
            {!access?.user ? (
              <>
                <p className="mt-1.5 max-w-prose text-[15px] leading-relaxed text-ink-soft">
                  Attach this pod to an account, so you can find it again by signing in rather than by finding the owner
                  link. Sign in first and you come straight back here.
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" asChild>
                    <Link to={authHref("signin", `${podPath(slug)}/settings`)}>Sign in</Link>
                  </Button>
                  <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" asChild>
                    <Link to={authHref("signup", `${podPath(slug)}/settings`)}>Create an account</Link>
                  </Button>
                </div>
                <p className="mt-2 text-[13px] leading-snug text-ink-faint">
                  Attaching needs the owner link in this browser.
                </p>
              </>
            ) : access.role === "owner" ? (
              <p className="mt-1.5 max-w-prose text-[15px] leading-relaxed text-ink-soft">
                This pod is attached to your account, {access.user.name}. The owner link still works as a backup.
              </p>
            ) : (
              <>
                <p className="mt-1.5 max-w-prose text-[15px] leading-relaxed text-ink-soft">
                  You are signed in as {access.user.name}, but this pod is not attached to your account. Attaching it
                  makes your account an owner, so you can manage the pod without the owner link.
                </p>
                {ownerKey ? (
                  <Button
                    variant="pixel"
                    size="lg"
                    className="mt-3 h-11 px-4 md:h-10"
                    onClick={() => void attachAccount()}
                    disabled={attaching}
                  >
                    {attaching ? "Attaching…" : "Attach this pod to my account"}
                  </Button>
                ) : (
                  <p className="mt-2 text-[15px] text-ink-soft">
                    This browser does not hold the owner key, so the pod cannot be attached from here.
                  </p>
                )}
              </>
            )}
            {attachError ? (
              <p role="alert" className={cn(FIELD_ERROR, "mt-3")}>
                {attachError}
              </p>
            ) : null}
            {attachNotice ? (
              <p role="status" className="mt-3 text-[13px] text-ink-faint">
                {attachNotice}
              </p>
            ) : null}
          </section>

          <section aria-labelledby="members-heading" className="border-t-2 border-border pt-8">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 id="members-heading" className="font-display text-3xl leading-none">
                Members
              </h2>
              <p className="text-[15px] text-ink-soft">
                {membersStatus === "ready"
                  ? `${members.length} ${members.length === 1 ? "account" : "accounts"}`
                  : "…"}
              </p>
            </div>
            <p className="mt-1.5 text-[15px] text-ink-soft">
              Accounts that belong to this pod. The owner link is not a member; it is the backup key.
            </p>

            <dl className="mt-3 grid gap-2 sm:grid-cols-3">
              {POD_ROLES.map((role) => (
                <div key={role} className="border-2 border-border p-2">
                  <dt className={LABEL}>{roleLabel(role)}</dt>
                  <dd className="mt-1 text-[15px] leading-snug text-ink-soft">{roleDescription(role)}</dd>
                </div>
              ))}
            </dl>

            <form onSubmit={addMemberByEmail} noValidate className="mt-4 border-2 border-border p-3">
              <h3 className="text-base font-bold uppercase tracking-wide">Add an account by email</h3>
              <p className="mt-1 text-[15px] leading-relaxed text-ink-soft">
                Use the email the account signed up with. A pod can have more than one owner.
              </p>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1 space-y-1">
                  <label htmlFor="member-email" className={LABEL}>
                    Email
                  </label>
                  <input
                    id="member-email"
                    type="email"
                    value={newMemberEmail}
                    maxLength={LIMITS.email}
                    autoComplete="email"
                    spellCheck={false}
                    onChange={(event) => {
                      setNewMemberEmail(event.target.value);
                      setNewMemberErrors({});
                      setMemberAddedNotice(null);
                    }}
                    aria-invalid={Boolean(newMemberErrors.email)}
                    aria-describedby={newMemberErrors.email ? "member-email-error" : undefined}
                    className={cn(FIELD, newMemberErrors.email && "border-destructive")}
                  />
                  {newMemberErrors.email ? (
                    <p id="member-email-error" className={FIELD_ERROR}>
                      {newMemberErrors.email}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1 sm:w-36">
                  <label htmlFor="member-role" className={LABEL}>
                    Role
                  </label>
                  <select
                    id="member-role"
                    value={newMemberRole}
                    onChange={(event) => {
                      setNewMemberRole(event.target.value as PodRole);
                      setNewMemberErrors({});
                      setMemberAddedNotice(null);
                    }}
                    className="h-11 w-full border-2 border-border bg-card px-2 text-base text-foreground focus-visible:border-foreground md:h-10"
                  >
                    {POD_ROLES.map((role) => (
                      <option key={role} value={role}>
                        {roleLabel(role)}
                      </option>
                    ))}
                  </select>
                </div>

                <Button
                  type="submit"
                  variant="pixel-outline"
                  size="lg"
                  className="h-11 px-3 md:h-10 sm:mt-[1.65rem]"
                  disabled={addingMember}
                >
                  {addingMember ? "Adding…" : "Add account"}
                </Button>
              </div>
              {newMemberErrors.form ? (
                <p role="alert" className={cn(FIELD_ERROR, "mt-2")}>
                  {newMemberErrors.form}
                </p>
              ) : null}
              {memberAddedNotice ? (
                <p role="status" className="mt-2 text-[13px] text-ink-faint">
                  {memberAddedNotice}
                </p>
              ) : null}
            </form>

            {membersStatus === "loading" ? (
              <p className="mt-4 text-[15px] text-ink-soft">Reading the members list. One moment.</p>
            ) : membersStatus === "error" ? (
              <div className="mt-4 border-2 border-destructive/70 p-3">
                <p className="text-[15px] text-ink-soft">{membersError}</p>
                <Button
                  variant="pixel-outline"
                  size="lg"
                  className="mt-2 h-11 px-3 md:h-10"
                  onClick={() => setReload((current) => current + 1)}
                >
                  Try again
                </Button>
              </div>
            ) : members.length === 0 ? (
              <p className="mt-4 border-t-2 border-foreground pt-4 text-[15px] text-ink-soft">
                No accounts belong to this pod yet. Attaching an account adds it here.
              </p>
            ) : (
              <ul aria-label="Accounts that belong to this pod" className="mt-3 border-t-2 border-foreground">
                {members.map((member) => (
                  <li key={member.userId} className="border-b-2 border-border py-3">
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                      <div className="min-w-0">
                        <p className="break-words text-base font-bold uppercase tracking-wide">
                          {member.name}
                          {member.userId === access?.user?.id ? (
                            <span className="ml-2 text-[13px] font-normal normal-case tracking-normal text-ink-faint">
                              you
                            </span>
                          ) : null}
                        </p>
                        <p className="mt-0.5 break-all text-[15px] tracking-wide text-foreground">
                          {member.accountId ? accountIdForDisplay(member.accountId) : "No account ID yet"}
                        </p>
                        <p className="break-all text-[13px] text-ink-faint">{member.email}</p>
                        <p className="mt-1 text-[15px] text-ink-soft">
                          {member.player ? (
                            <>
                              Roster name:{" "}
                              <Link
                                to={
                                  publicProfilePathForPlayer(member.player) ??
                                  `${podPath(slug)}/players/${encodeURIComponent(member.player.id)}`
                                }
                                className="font-bold text-foreground underline underline-offset-4"
                              >
                                {member.player.name}
                              </Link>
                            </>
                          ) : (
                            <span className="text-ink-faint">No roster name claimed.</span>
                          )}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {canManageMember(member, access?.user?.id) ? (
                          <>
                            <label htmlFor={`member-role-${member.userId}`} className="sr-only">
                              Role for {member.name}
                            </label>
                            <select
                              id={`member-role-${member.userId}`}
                              value={member.role}
                              disabled={memberBusyId !== null}
                              onChange={(event) => void changeMemberRole(member, event.target.value as PodRole)}
                              className="h-11 border-2 border-border bg-card px-2 text-base text-foreground focus-visible:border-foreground md:h-10"
                            >
                              {POD_ROLES.map((role) => (
                                <option key={role} value={role}>
                                  {roleLabel(role)}
                                </option>
                              ))}
                            </select>
                            <Button
                              variant="pixel-outline"
                              size="lg"
                              className="h-11 px-3 md:h-10"
                              onClick={() => {
                                setRemovingMemberError(null);
                                setRemovingMember(member);
                              }}
                              disabled={memberBusyId !== null}
                            >
                              Remove
                            </Button>
                          </>
                        ) : (
                          <p className="max-w-[16rem] text-[13px] leading-snug text-ink-faint">
                            {memberManageNote(member, access?.user?.id)}
                          </p>
                        )}
                      </div>
                    </div>
                    <p className="mt-1 text-[13px] leading-snug text-ink-faint">
                      {roleDescription(member.role)}
                    </p>
                  </li>
                ))}
              </ul>
            )}

            {memberMessage ? (
              <p role="alert" className={cn(FIELD_ERROR, "mt-3")}>
                {memberMessage}
              </p>
            ) : null}
          </section>

          {ownerKey ? (
            <>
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
                      {copyState === "copied" ? "Copied" : "Invite link"}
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
                        value={ownerLink(slug, ownerKey)}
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
                  This browser holds the pod&rsquo;s owner key. Forgetting it leaves the pod in place, but this device
                  stops being its owner.
                </p>
                <Button
                  variant="pixel-outline"
                  size="lg"
                  className="mt-3 h-11 px-4 md:h-10"
                  onClick={() => setForgetOpen(true)}
                >
                  Forget the owner key
                </Button>
              </section>
            </>
          ) : null}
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
      <ConfirmDialog
        open={unlinkingPlayer !== null}
        title={unlinkingPlayer ? `Unlink ${unlinkingPlayer.name}?` : "Unlink this name?"}
        confirmLabel="Unlink name"
        busyLabel="Unlinking…"
        busy={unlinking}
        error={unlinkError}
        onConfirm={() => void confirmUnlink()}
        onCancel={() => {
          if (unlinking) return;
          setUnlinkingPlayer(null);
          setUnlinkError(null);
        }}
      >
        {unlinkingPlayer ? (
          <>
            <p>
              {unlinkingPlayer.name} stops being connected to the account that claimed it. The roster name and every
              game stay exactly as they are.
            </p>
            <p>A new personal link can be made afterwards.</p>
          </>
        ) : null}
      </ConfirmDialog>

      <ConfirmDialog
        open={removingMember !== null}
        title={removingMember ? `Remove ${removingMember.name}?` : "Remove this member?"}
        confirmLabel="Remove member"
        busyLabel="Removing…"
        busy={removingMemberBusy}
        error={removingMemberError}
        onConfirm={() => void confirmRemoveMember()}
        onCancel={() => {
          if (removingMemberBusy) return;
          setRemovingMember(null);
          setRemovingMemberError(null);
        }}
      >
        {removingMember ? (
          <>
            <p>
              {removingMember.name} leaves this pod&rsquo;s accounts. Their claimed roster name, if any, stays on the
              roster, and every game stays.
            </p>
            <p>They can claim a name again only with a new personal link.</p>
          </>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
