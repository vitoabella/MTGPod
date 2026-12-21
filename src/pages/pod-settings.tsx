import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router";

import { Hint } from "@/components/hint";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { AccentPicker, PatternPicker } from "@/components/pod-skin-picker";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ClaimInvitePanel, MemberRow, RosterRow } from "@/components/roster-row";
import { CommanderSettingsRow } from "@/components/commander-settings-row";
import { SettingsSidebar } from "@/components/settings-sidebar";
import { Glyph } from "@/components/pixel-glyph";
import { PixelSelect } from "@/components/pixel-select";
import { PodNameField } from "@/components/pod-name-field";
import { goToSection } from "@/components/section-pill";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { ErrorPanel, LoadingPanel, MissingScreen } from "@/components/status-panels";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { authHref } from "@/lib/auth-validation";
import { personalClaimLink, moveClaimToken } from "@/lib/claim-token";
import { PODS_BOARD_NAME } from "@/lib/leaderboard-view";
import {
  POD_ROLES,
  addMemberEmailError,
  addMemberRefusal,
  memberRefusal,
  roleDescription,
  roleLabel,
} from "@/lib/membership";
import {
  forgetInviteKey,
  forgetOwnerKey,
  inviteLink,
  moveOwnerKey,
  ownerLink,
  readInviteKey,
  readOwnerKey,
  saveInviteKey,
} from "@/lib/owner-key";
import { LOCALITY_CHOICES, UNIVERSAL_TIME_LABEL, browserTimeZone, localityNote } from "@/lib/pod-locality";
import { deletionDueSentence, deletionRequestSentence } from "@/lib/pod-deletion-view";
import {
  podSettingsGroups,
  podSettingsHeadingId,
  podSettingsPanelId,
  podSettingsSectionOnScreen,
  type PodSettingsSectionId,
} from "@/lib/pod-settings-sections";
import { moveSeenThrough } from "@/lib/seen";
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
import { accentStyle, patternStyle, podSkinOf } from "@/lib/pod-skin";
import { SECTION_OFFSET } from "@/lib/section-pill";
import { playTap } from "@/lib/sound";
import { STANDINGS_NAME } from "@/lib/standings-view";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { useDocumentTitle } from "@/lib/use-document-title";
import { cn } from "@/lib/utils";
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
import { POD_DELETION_DAYS } from "@shared/pod-deletion";

type SettingsStatus = "loading" | "ready" | "error" | "notFound" | "denied" | "deleted";
type PlayedStatus = "loading" | "ready" | "error";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";
const ACTION = "h-11 px-3 md:h-10";

export function PodSettingsPage() {
  const params = useParams<{ podName: string }>();
  const podName = params.podName ?? "";
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [ownerKey, setOwnerKey] = useState<string | null>(() => (podName ? readOwnerKey(podName) : null));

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
  /**
   * True once a name saved from this page has moved the pod to a new address,
   * until the owner edits the name again: the notice under Pod details then
   * asks for the new owner link to be saved and shared.
   */
  const [renamed, setRenamed] = useState(false);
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

  /** The key of the pod's invite link as this browser holds it, or null when it holds none. */
  const [inviteKey, setInviteKey] = useState<string | null>(() => (podName ? readInviteKey(podName) : null));
  const [inviteCopyState, setInviteCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const [newInviteOpen, setNewInviteOpen] = useState(false);
  const [makingInvite, setMakingInvite] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const [claimLink, setClaimLink] = useState<{ playerId: string; url: string } | null>(null);
  const [claimBusyId, setClaimBusyId] = useState<string | null>(null);
  const [claimCopyState, setClaimCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const [claimError, setClaimError] = useState<{ playerId: string; message: string } | null>(null);
  /** The roster name whose invite panel stands open under its row, or null when none does. */
  const [inviteOpenId, setInviteOpenId] = useState<string | null>(null);
  const [unlinkingPlayer, setUnlinkingPlayer] = useState<PlayerSummary | null>(null);
  const [unlinking, setUnlinking] = useState(false);
  const [unlinkError, setUnlinkError] = useState<string | null>(null);

  const [attaching, setAttaching] = useState(false);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [attachNotice, setAttachNotice] = useState<string | null>(null);

  /** True while the dialog that asks to delete the pod stands open. */
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [newMemberRole, setNewMemberRole] = useState<PodRole>("member");
  const [newMemberErrors, setNewMemberErrors] = useState<{ email?: string; form?: string }>({});
  const [addingMember, setAddingMember] = useState(false);
  const [memberAddedNotice, setMemberAddedNotice] = useState<string | null>(null);
  /** True while the form that adds a member by email stands open under the list. */
  const [addMemberOpen, setAddMemberOpen] = useState(false);

  useDocumentTitle(pod ? `${pod.name} · Settings · MTGPod` : "Pod settings · MTGPod");

  const handleRenameFocusDone = useCallback(() => setRenameFocusId(null), []);

  // Read once: the clock this browser is set to does not change while the page is open.
  const browserZone = useMemo(() => browserTimeZone(), []);
  const reducedMotion = useReducedMotion();

  // The sections the page can show: the last three need a key this browser holds, Delete pod needs the owner, and a pod that is pending deletion has nothing left to change.
  const pendingDeletion = Boolean(pod?.deletion && !pod.deletion.deleted);
  /** True when this owner is the only one in the pod, so that asking to delete it deletes it at once. */
  const deletesAtOnce = Boolean(access?.isOwner && access.deletesAtOnce);
  const groups = useMemo(
    () =>
      podSettingsGroups({
        inviteLink: Boolean((inviteKey || ownerKey) && access?.isOwner),
        ownerKey: Boolean(ownerKey),
        owner: Boolean(access?.isOwner),
        pendingDeletion,
      }),
    [inviteKey, ownerKey, access?.isOwner, pendingDeletion],
  );
  // The section on screen lives in the address, so a reload or a link opens the page where it was left.
  const active = podSettingsSectionOnScreen(searchParams.get("section"), groups);
  const pendingReveal = useRef<{ id: PodSettingsSectionId; focus: boolean } | null>(null);

  /**
   * Brings a section's panel on screen. The address is replaced rather than
   * added to, so the back button leaves the settings instead of stepping
   * through their sections. The heading is scrolled to once the panel stands,
   * and takes focus too when another part of the page sent the owner here.
   */
  function openSection(id: PodSettingsSectionId, options: { focus?: boolean } = {}) {
    const focus = Boolean(options.focus);
    if (id === active) {
      revealSection(id, focus);
      return;
    }
    pendingReveal.current = { id, focus };
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.set("section", id);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  }

  /** Brings a panel's heading to the top of the window, and focuses it when the owner was sent here. */
  function revealSection(id: PodSettingsSectionId, focus: boolean) {
    const section = { id: podSettingsHeadingId(id) };
    if (focus) {
      goToSection(section, reducedMotion);
      return;
    }
    const heading = document.getElementById(section.id);
    if (!heading) return;
    const top = heading.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: Math.max(0, Math.round(top - SECTION_OFFSET)), behavior: reducedMotion ? "auto" : "smooth" });
  }

  useEffect(() => {
    const pending = pendingReveal.current;
    if (!pending || pending.id !== active) return;
    pendingReveal.current = null;
    revealSection(pending.id, pending.focus);
  }, [active, reducedMotion]);

  useEffect(() => {
    if (!podName) return;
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
    setInviteOpenId(null);
    setUnlinkError(null);
    setAttachError(null);
    setDeleteError(null);
    setCancelError(null);
    setNewMemberErrors({});
    setMemberAddedNotice(null);
    setAddMemberOpen(false);

    (async () => {
      try {
        const [podResponse, accessResponse] = await Promise.all([
          api.getPod(podName, ownerKey, controller.signal),
          api.getAccess(podName, ownerKey, controller.signal),
        ]);
        if (controller.signal.aborted) return;

        setPod(podResponse.pod);
        setAccess(accessResponse);
        setDetails(podDetailsFromPod(podResponse.pod));
        setSkin(podSkinOf(podResponse.pod));

        // A deleted pod has no settings left: its page says so, whoever asks.
        if (podResponse.pod.deletion?.deleted) {
          setStatus("deleted");
          return;
        }

        if (!accessResponse.isOwner) {
          setStatus("denied");
          return;
        }

        const playersResponse = await api.getPlayers(podName, ownerKey, controller.signal);
        if (controller.signal.aborted) return;
        setPlayers(playersResponse.players);
        setStatus("ready");
        setPlayedStatus("loading");

        try {
          const membersResponse = await api.getMembers(podName, ownerKey, controller.signal);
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
            api.getStats(podName, seasonId, ownerKey, controller.signal),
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
            forgetOwnerKey(podName);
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
  }, [podName, ownerKey, reload]);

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
      const previousName = pod.name;
      const response = await api.updatePod(podName, podDetailsRequest(details), ownerKey);
      setPod(response.pod);
      setDetails(podDetailsFromPod(response.pod));
      setDetailsSaved(true);

      // A new name is a new address. This browser's key, seen mark and personal
      // links follow the pod, and the page moves to where the pod lives now.
      if (response.pod.name !== previousName) {
        moveOwnerKey(previousName, response.pod.name);
        moveSeenThrough(previousName, response.pod.name);
        for (const player of players) moveClaimToken(previousName, response.pod.name, player.id);
        // Only this browser's key followed the pod, so the owner is asked to save and
        // share the new link. A copy of the old address is no copy of the new one.
        setRenamed(true);
        setCopyState("idle");
        // The section on screen travels with the page.
        navigate(`${podPath(response.pod.name)}/settings${location.search}`, { replace: true });
      }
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
      const response = await api.updatePodSkin(podName, skin, ownerKey);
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

  /** A roster name as the API now holds it, in the roster and in the member row that claims it. */
  function replacePlayer(player: PlayerSummary) {
    setPlayers((current) => current.map((entry) => (entry.id === player.id ? player : entry)));
    setMembers((current) =>
      current.map((member) => (member.player?.id === player.id ? { ...member, player } : member)),
    );
  }

  async function renamePlayer(player: PlayerSummary, name: string) {
    const response = await api.updatePlayer(podName, player.id, { name: name.trim() }, ownerKey);
    replacePlayer(response.player);
    setRenameNotice((current) => (current?.playerId === player.id ? null : current));
  }

  async function changeCommander(player: PlayerSummary, commander: CommanderCard | null) {
    const response = await api.updatePlayer(
      podName,
      player.id,
      { commanderCardId: commander?.id ?? null },
      ownerKey,
    );
    replacePlayer(response.player);
  }

  function askRemove(player: PlayerSummary) {
    setRemoveError(null);
    setRemovingPlayer(player);
  }

  async function confirmRemove() {
    if (!removingPlayer) return;
    const player = removingPlayer;
    setRemoving(true);
    setRemoveError(null);
    try {
      await api.deletePlayer(podName, player.id, ownerKey);
      setPlayers((current) => current.filter((entry) => entry.id !== player.id));
      setMembers((current) =>
        current.map((member) => (member.player?.id === player.id ? { ...member, player: null } : member)),
      );
      setClaimLink((current) => (current?.playerId === player.id ? null : current));
      setRenameNotice((current) => (current?.playerId === player.id ? null : current));
      setInviteOpenId((current) => (current === player.id ? null : current));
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
      await navigator.clipboard.writeText(ownerLink(podName, ownerKey));
      setCopyState("copied");
      playTap();
    } catch {
      setCopyState("failed");
    }
  }

  /** The pod's invite link as this browser can rebuild it, or null while this browser holds no key that can. */
  function inviteHrefFor(name = podName): string | null {
    // A pod made before invite links existed has no invite key: its owner link was its only link.
    const key = readInviteKey(name) ?? readOwnerKey(name);
    return key ? inviteLink(name, key) : null;
  }

  async function copyInviteLink() {
    const href = inviteHrefFor();
    if (!href) return;
    try {
      await navigator.clipboard.writeText(href);
      setInviteCopyState("copied");
      playTap();
    } catch {
      setInviteCopyState("failed");
    }
  }

  /** Makes a new invite link, which this browser keeps and the old link stops working at once. */
  async function makeInviteLink() {
    if (makingInvite) return;
    setMakingInvite(true);
    setInviteError(null);
    try {
      const response = await api.makeInviteLink(podName, ownerKey);
      saveInviteKey(podName, response.inviteToken);
      setInviteKey(response.inviteToken);
      setNewInviteOpen(false);
      setInviteCopyState("idle");
    } catch (error) {
      setInviteError(memberRefusal(error));
    } finally {
      setMakingInvite(false);
    }
  }

  /** Brings "Keep this pod safe" on screen, where the pod is attached to an account. */
  function goToKeepThisPodSafe() {
    openSection("account", { focus: true });
  }

  /** Asks the API to delete the pod: at once when this owner is the only one in it, and otherwise after sixty days, unless an owner cancels. */
  async function requestDeletion() {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const response = await api.requestPodDeletion(podName, ownerKey);
      setPod(response.pod);
      setDeleteOpen(false);
      // A pod deleted at once has no settings left, just as when it is opened again later.
      if (response.pod.deletion?.deleted) setStatus("deleted");
    } catch (error) {
      setDeleteError(messageForError(error));
    } finally {
      setDeleting(false);
    }
  }

  /** Cancels the pod's deletion, which ends its archive: the pod can be changed again. */
  async function cancelDeletion() {
    if (cancelling) return;
    setCancelling(true);
    setCancelError(null);
    try {
      const response = await api.cancelPodDeletion(podName, ownerKey);
      setPod(response.pod);
    } catch (error) {
      setCancelError(messageForError(error));
    } finally {
      setCancelling(false);
    }
  }

  /** Pressing Invite makes the name's personal link and copies it at once; pressing it again closes the result. */
  function invite(player: PlayerSummary) {
    setClaimError(null);
    if (inviteOpenId === player.id) {
      setInviteOpenId(null);
      setClaimLink(null);
      setClaimCopyState("idle");
      return;
    }
    setInviteOpenId(player.id);
    void createPersonalLink(player);
  }

  /** Closes the result of an invite: the link was sent, or the owner is done with it. */
  function closeInvite() {
    setInviteOpenId(null);
    setClaimLink(null);
    setClaimCopyState("idle");
  }

  async function createPersonalLink(player: PlayerSummary) {
    if (claimBusyId) return;
    setClaimBusyId(player.id);
    setClaimError(null);
    setClaimCopyState("idle");
    try {
      const response = await api.createClaimLink(podName, player.id, ownerKey);
      const url = personalClaimLink(podName, player.id, response.claimToken);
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
      await api.deleteClaimLink(podName, playerId, ownerKey);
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
      await api.attachOwner(podName, ownerKey);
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
      await api.updateMemberRole(podName, member.userId, role, ownerKey);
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
      await api.removeMember(podName, removingMember.userId, ownerKey);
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
        podName,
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
    forgetOwnerKey(podName);
    forgetInviteKey(podName);
    setForgetOpen(false);
    navigate(podPath(podName));
  }

  const backToPod = (
    <Button variant="pixel-outline" size="lg" className={ACTION} asChild>
      <Link to={podPath(podName)}>Back to pod</Link>
    </Button>
  );

  if (status === "notFound") {
    return (
      <MissingScreen>
        <p>
          Nothing lives at <span className="break-all text-foreground">{podName}</span>. Check the pod link you were given,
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

  if (status === "deleted" && pod?.deletion) {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader action={backToPod} />
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
          <Breadcrumbs
            items={[{ label: "Home", to: "/" }, { label: pod.name, to: podPath(podName) }, { label: "Settings" }]}
            className="mb-4"
          />
          <h1 className="font-display text-4xl leading-none md:text-5xl">Pod settings</h1>
          <div role="status" className="mt-5 border-2 border-border p-5">
            <h2 className="font-display text-2xl leading-none md:text-3xl">
              This pod has been deleted
            </h2>
            <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">
              {deletionDueSentence(pod.deletion)} Nobody can change its settings or record games in it any more. Its
              games, its trophies and its figures stay on {PODS_BOARD_NAME}.
            </p>
            <Button variant="pixel" size="lg" className="mt-4 h-11 px-4 md:h-10" asChild>
              <Link to={podPath(podName)}>Back to the pod</Link>
            </Button>
          </div>
        </main>
        <SiteFooter>
          <p>MTGPod · Settings are kept by the pod&rsquo;s owner.</p>
        </SiteFooter>
      </div>
    );
  }

  if (status === "denied") {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader action={backToPod} />
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
          <Breadcrumbs
            items={[{ label: "Home", to: "/" }, { label: pod.name, to: podPath(podName) }, { label: "Settings" }]}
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
              <Link to={podPath(podName)}>Back to the pod</Link>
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
  const inviteHref = inviteKey ? inviteLink(podName, inviteKey) : null;
  // The offer to switch to this browser's clock stands only while it differs from the chosen locality.
  const browserLocalityOffered = browserZone !== null && browserZone !== details.timeZone;
  const unsaved = new Set<PodSettingsSectionId>();
  if (detailsChanged) unsaved.add("details");
  if (skinChanged) unsaved.add("look");
  // Accounts that belong to the pod without a roster name stand under the names.
  const namelessMembers = members.filter((member) => member.player === null);
  const memberFor = (player: PlayerSummary) => members.find((member) => member.player?.id === player.id) ?? null;
  const panelProps = (id: PodSettingsSectionId) => ({
    id: podSettingsPanelId(id),
    role: "tabpanel" as const,
    "aria-labelledby": podSettingsHeadingId(id),
    hidden: active !== id,
  });

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader action={backToPod} />

      <main id="content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <Breadcrumbs
          items={[{ label: "Home", to: "/" }, { label: pod.name, to: podPath(podName) }, { label: "Settings" }]}
          className="mb-4"
        />
        <h1 className="font-display text-4xl leading-none md:text-5xl">Pod settings</h1>
        <p className="mt-2 text-[15px] text-ink-soft">
          {pod.isPrivate ? "This pod is private." : "This pod is public."}
        </p>
        {access?.hiddenFromBoard ? (
          <p role="status" className="mt-4 max-w-3xl border-2 border-border p-3 text-[15px] leading-snug text-ink-soft">
            The site&rsquo;s administrator has hidden this pod from {PODS_BOARD_NAME}. Its page, its games and its
            trophies are untouched, and it returns to the board when they show it again.
          </p>
        ) : null}

        <div className="mt-8 grid grid-cols-1 gap-y-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-x-10">
          <SettingsSidebar
            groups={groups}
            active={active}
            onSelect={(id) => openSection(id)}
            unsaved={unsaved}
            accent={currentSkin.accent}
          />

          <div className="min-w-0 max-w-3xl">
            <section {...panelProps("details")}>
              <h2 id={podSettingsHeadingId("details")} className="font-display text-3xl leading-none">
                Pod details
              </h2>
              <p className="mt-1.5 text-[15px] text-ink-soft">
                The name the leaderboard sits under, which is also the pod&rsquo;s address; who can see the games; and
                where in the world the pod plays.
              </p>

              <form onSubmit={saveDetails} noValidate className="mt-4 space-y-5">
                <PodNameField
                  id="settings-pod-name"
                  value={details.name}
                  error={detailsErrors.name}
                  currentName={pod.name}
                  onChange={(value) => {
                    setDetails((current) => ({ ...current, name: value }));
                    setDetailsSaved(false);
                    setRenamed(false);
                    setDetailsErrors((current) => ({ ...current, name: undefined, form: undefined }));
                  }}
                />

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

                {renamed ? (
                  <div role="status" className="border-2 border-amber p-3 md:p-4">
                    <div className="flex items-start gap-3">
                      <span aria-hidden="true" className="mt-0.5 shrink-0">
                        <Glyph name="links" />
                      </span>
                      <div className="min-w-0 flex-1 space-y-2">
                        <p className="text-base leading-snug">
                          The pod has a new address. Links to the old one no longer open it.
                        </p>
                        <p className="text-[15px] leading-snug text-ink-soft">
                          {access?.role === "owner"
                            ? "Any other browser or device needs the pod’s new links, so send your pod the new invite link. This pod is attached to your account, so you can always open it by signing in."
                            : "Any other browser or device needs the pod’s new links. Send your pod the new invite link, and keep the new owner link somewhere safe or attach the pod to an account."}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          {inviteKey || ownerKey ? (
                            <Button
                              type="button"
                              variant="pixel-outline"
                              size="lg"
                              className="h-11 px-4 md:h-10"
                              onClick={() => void copyInviteLink()}
                            >
                              {inviteCopyState === "copied" ? "Copied" : "Copy the new invite link"}
                            </Button>
                          ) : null}
                          {access?.role === "owner" ? null : (
                            <Button
                              type="button"
                              variant="pixel-outline"
                              size="lg"
                              className="h-11 px-4 md:h-10"
                              onClick={goToKeepThisPodSafe}
                            >
                              {access?.user ? "Attach this pod to my account" : "Attach an account"}
                            </Button>
                          )}
                          {inviteCopyState === "copied" ? (
                            <p className="text-[13px] text-ink-faint">Invite link copied.</p>
                          ) : inviteCopyState === "failed" ? (
                            <p className="text-[13px] leading-snug text-ink-faint">
                              The browser would not copy for you. The Invite link section below shows the link, ready
                              to copy by hand.
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}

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

            <section {...panelProps("look")}>
              <h2 id={podSettingsHeadingId("look")} className="font-display text-3xl leading-none">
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

            <section {...panelProps("people")}>
              <div style={accentStyle(currentSkin.accent)}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h2 id={podSettingsHeadingId("people")} className="font-display text-3xl leading-none">
                    Players &amp; members
                  </h2>
                  <p className="text-[15px] text-ink-soft">
                    {players.length} {players.length === 1 ? "name" : "names"}
                    {membersStatus === "ready"
                      ? ` · ${members.length} ${members.length === 1 ? "member" : "members"}`
                      : ""}
                  </p>
                </div>
                <p className="mt-1.5 text-[15px] text-ink-soft">
                  Everyone in this pod: each name on the roster, the account behind it once it is claimed, and the role
                  that account holds.
                </p>

                <dl className="mt-4 grid gap-3 border-y-2 border-border py-3 sm:grid-cols-3 sm:gap-0 sm:divide-x-2 sm:divide-border">
                  {POD_ROLES.map((role) => (
                    <div key={role} className="sm:px-4 sm:first:pl-0 sm:last:pr-0">
                      <dt className={LABEL}>{roleLabel(role)}</dt>
                      <dd className="mt-1 text-[15px] leading-snug text-ink-soft">{roleDescription(role)}</dd>
                    </div>
                  ))}
                </dl>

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
                    No names on the roster yet. Add players from the pod page.
                  </p>
                ) : (
                  <ul aria-label="Players and members of this pod" className="mt-4 border-t-2 border-foreground">
                    {players.map((player) => {
                      const member = memberFor(player);
                      return (
                        <RosterRow
                          key={player.id}
                          player={player}
                          member={member}
                          players={players}
                          podAccent={currentSkin.accent}
                          currentUserId={access?.user?.id}
                          memberBusy={memberBusyId !== null}
                          removing={removing && removingPlayer?.id === player.id}
                          canRemove={canRemovePlayer(player.id, played, playedStatus === "ready")}
                          renameFocus={renameFocusId === player.id}
                          renameNotice={renameNotice?.playerId === player.id ? renameNotice.message : null}
                          onRenameFocusDone={handleRenameFocusDone}
                          onRename={(name) => renamePlayer(player, name)}
                          onRoleChange={(role) => {
                            if (member) void changeMemberRole(member, role);
                          }}
                          onInvite={() => invite(player)}
                          inviting={claimBusyId === player.id}
                          inviteOpen={inviteOpenId === player.id}
                          onUnlink={() => {
                            setUnlinkError(null);
                            setUnlinkingPlayer(player);
                          }}
                          onRemove={() => askRemove(player)}
                        >
                          {!player.claimed && inviteOpenId === player.id ? (
                            <ClaimInvitePanel
                              player={player}
                              link={claimLink?.playerId === player.id ? claimLink : null}
                              copyState={claimLink?.playerId === player.id ? claimCopyState : "idle"}
                              error={claimError?.playerId === player.id ? claimError.message : null}
                              onCopyLink={(url) => void copyPersonalLink(url)}
                              onDone={closeInvite}
                            />
                          ) : null}
                        </RosterRow>
                      );
                    })}
                    {namelessMembers.map((member) => (
                      <MemberRow
                        key={member.userId}
                        member={member}
                        podAccent={currentSkin.accent}
                        currentUserId={access?.user?.id}
                        memberBusy={memberBusyId !== null}
                        removing={removingMemberBusy && removingMember?.userId === member.userId}
                        onRoleChange={(role) => void changeMemberRole(member, role)}
                        onRemove={() => {
                          setRemovingMemberError(null);
                          setRemovingMember(member);
                        }}
                      />
                    ))}
                    <li className="py-4">
                      {addMemberOpen ? (
                        <form onSubmit={addMemberByEmail} noValidate className="border-2 border-border p-3">
                          <h3 className="text-base font-bold uppercase tracking-wide">Add a member by email</h3>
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
                                autoFocus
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

                            <PixelSelect
                              id="member-role"
                              label="Role"
                              value={newMemberRole}
                              options={POD_ROLES.map((role) => ({ value: role, label: roleLabel(role) }))}
                              onChange={(value) => {
                                setNewMemberRole(value as PodRole);
                                setNewMemberErrors({});
                                setMemberAddedNotice(null);
                              }}
                              className="sm:w-36 sm:shrink-0"
                            />

                            <div className="flex gap-2 sm:pt-[1.65rem]">
                              <Button
                                type="submit"
                                variant="pixel-outline"
                                size="lg"
                                className={ACTION}
                                disabled={addingMember}
                              >
                                {addingMember ? "Adding…" : "Add member"}
                              </Button>
                              <Button
                                type="button"
                                variant="pixel-outline"
                                size="lg"
                                className={ACTION}
                                disabled={addingMember}
                                onClick={() => {
                                  setAddMemberOpen(false);
                                  setNewMemberErrors({});
                                }}
                              >
                                Cancel
                              </Button>
                            </div>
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
                      ) : (
                        <Button
                          variant="pixel-outline"
                          size="lg"
                          className="h-11 w-full md:h-10"
                          aria-expanded={false}
                          onClick={() => {
                            setNewMemberErrors({});
                            setMemberAddedNotice(null);
                            setAddMemberOpen(true);
                          }}
                        >
                          Add member
                        </Button>
                      )}
                    </li>
                  </ul>
                )}

                {players.length === 0 && namelessMembers.length > 0 ? (
                  <ul aria-label="Members of this pod without a roster name" className="mt-4 border-t-2 border-foreground">
                    {namelessMembers.map((member) => (
                      <MemberRow
                        key={member.userId}
                        member={member}
                        podAccent={currentSkin.accent}
                        currentUserId={access?.user?.id}
                        memberBusy={memberBusyId !== null}
                        removing={removingMemberBusy && removingMember?.userId === member.userId}
                        onRoleChange={(role) => void changeMemberRole(member, role)}
                        onRemove={() => {
                          setRemovingMemberError(null);
                          setRemovingMember(member);
                        }}
                      />
                    ))}
                  </ul>
                ) : null}

                {playedStatus === "loading" && players.length > 0 ? (
                  <p role="status" className="mt-3 text-[13px] text-ink-faint">
                    Checking which names have played a game. Removing waits for that.
                  </p>
                ) : playedStatus === "ready" ? (
                  <p className="mt-3 text-[13px] text-ink-faint">
                    A name with recorded games stays on the roster: it can be renamed, but not removed.
                  </p>
                ) : null}

                {membersStatus === "loading" ? (
                  <p role="status" className="mt-3 text-[15px] text-ink-soft">
                    Reading the members list. One moment.
                  </p>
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
                ) : null}

                {memberMessage ? (
                  <p role="alert" className={cn(FIELD_ERROR, "mt-3")}>
                    {memberMessage}
                  </p>
                ) : null}
              </div>
            </section>

            <section {...panelProps("commanders")}>
              <h2 id={podSettingsHeadingId("commanders")} className="font-display text-3xl leading-none">
                Commanders
              </h2>
              <p className="mt-1.5 text-[15px] text-ink-soft">
                The commander each player usually brings, and the decks they keep. A game picks from the decks, or
                searches for any other commander.
              </p>
              {players.length === 0 ? (
                <p className="mt-4 border-t-2 border-foreground pt-4 text-[15px] text-ink-soft">
                  No players on the roster yet. Add players from the pod page.
                </p>
              ) : (
                <ul aria-label="Usual commanders and decks" className="mt-4 border-t-2 border-foreground">
                  {players.map((player) => (
                    <CommanderSettingsRow
                      key={player.id}
                      podName={podName}
                      player={player}
                      podAccent={currentSkin.accent}
                      ownerKey={ownerKey}
                      onChange={(commander) => changeCommander(player, commander)}
                      onDecksChange={(changed) => replacePlayer(changed)}
                    />
                  ))}
                </ul>
              )}
            </section>

            <section {...panelProps("account")}>
              <h2 id={podSettingsHeadingId("account")} className="font-display text-3xl leading-none">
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
                      <Link to={authHref("signin", `${podPath(podName)}/settings`)}>Sign in</Link>
                    </Button>
                    <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" asChild>
                      <Link to={authHref("signup", `${podPath(podName)}/settings`)}>Create an account</Link>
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

            {(inviteKey || ownerKey) && access?.isOwner ? (
              <section {...panelProps("invite-link")}>
                <h2 id={podSettingsHeadingId("invite-link")} className="font-display text-3xl leading-none">
                  Invite link
                </h2>
                <div className="mt-4 border-2 border-foreground p-4">
                  <Hint
                    label="About the invite link"
                    className={LABEL}
                    content="Send this link to the people you play with. Everyone who opens it can record games, and can claim a roster name once they have an account. It never lets them change these settings."
                  >
                    For your pod
                  </Hint>
                  {inviteHref ? (
                    <>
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
                          {inviteCopyState === "copied" ? "Copied" : "Copy link"}
                        </Button>
                        <p role="status" className={cn("text-[13px] text-ink-faint", inviteCopyState !== "copied" && "sr-only")}>
                          {inviteCopyState === "copied" ? "Invite link copied." : ""}
                        </p>
                      </div>
                    </>
                  ) : (
                    <p className="mt-2 text-[15px] leading-snug text-ink-soft">
                      This pod has no invite link in this browser yet. Make one to send to your pod.
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-3 border-t-2 border-border pt-3">
                    <Button
                      variant="pixel-outline"
                      size="lg"
                      className="h-11 px-4 md:h-10"
                      onClick={() => {
                        setInviteError(null);
                        setNewInviteOpen(true);
                      }}
                    >
                      Make a new invite link
                    </Button>
                    <p className="text-[13px] leading-snug text-ink-faint">The old link stops working at once.</p>
                  </div>
                  {inviteError ? (
                    <p role="alert" className={cn(FIELD_ERROR, "mt-2")}>
                      {inviteError}
                    </p>
                  ) : null}
                </div>
              </section>
            ) : null}

            {ownerKey ? (
              <>
                <section {...panelProps("owner-link")}>
                  <h2 id={podSettingsHeadingId("owner-link")} className="font-display text-3xl leading-none">
                    Owner link
                  </h2>
                  <div className="mt-4 border-2 border-border p-4">
                    <p className="text-base leading-relaxed">
                      This link owns the pod: whoever holds it can change these settings and manage its members. Keep
                      it to yourself, and send the invite link to your pod instead.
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
                          value={ownerLink(podName, ownerKey)}
                          onFocus={(event) => event.currentTarget.select()}
                          className="block w-full resize-none break-all border-2 border-border bg-background px-2 py-2 text-[15px] leading-snug text-ink-soft"
                        />
                      </div>
                    ) : null}
                  </div>
                </section>

                <section {...panelProps("device")}>
                  <h2 id={podSettingsHeadingId("device")} className="font-display text-3xl leading-none">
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

            {access?.isOwner ? (
              <section {...panelProps("delete")}>
                <h2 id={podSettingsHeadingId("delete")} className="font-display text-3xl leading-none">
                  Delete pod
                </h2>
                {pod.deletion && !pod.deletion.deleted ? (
                  <div role="status" className="mt-4 border-2 border-amber p-3 md:p-4">
                    <div className="space-y-2">
                      <p className="text-base leading-snug">This pod is pending deletion.</p>
                      <p className="text-[15px] leading-snug text-ink-soft">
                        {deletionRequestSentence(pod.deletion)} {deletionDueSentence(pod.deletion)}
                      </p>
                      <p className="text-[15px] leading-snug text-ink-soft">
                        Until then the pod is archived. Everyone can still open it, but games cannot be recorded and
                        nothing in these settings can be changed.
                      </p>
                      <div className="pt-1">
                        <Button
                          variant="pixel-outline"
                          size="lg"
                          className="h-11 px-4 md:h-10"
                          onClick={() => void cancelDeletion()}
                          disabled={cancelling}
                        >
                          {cancelling ? "Cancelling…" : "Cancel deletion"}
                        </Button>
                      </div>
                      {cancelError ? (
                        <p role="alert" className={FIELD_ERROR}>
                          {cancelError}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <>
                    {deletesAtOnce ? (
                      <p className="mt-1.5 max-w-prose text-[15px] leading-relaxed text-ink-soft">
                        You are the only one in this pod, so it is deleted as soon as you ask: there is no waiting
                        period and nothing brings it back. Its games, its trophies and its figures stay on the server
                        and on {PODS_BOARD_NAME}.
                      </p>
                    ) : (
                      <>
                        <p className="mt-1.5 max-w-prose text-[15px] leading-relaxed text-ink-soft">
                          Deleting a pod archives it at once. Everyone can still open it and see who asked for its
                          deletion, but games cannot be recorded and nothing in it can be changed.
                        </p>
                        <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">
                          The pod is deleted {POD_DELETION_DAYS} days later. Any owner can cancel until then; after
                          that, nothing brings it back. Its games, its trophies and its figures stay on the server and
                          on {PODS_BOARD_NAME}.
                        </p>
                      </>
                    )}
                    <Button
                      variant="pixel-outline"
                      size="lg"
                      className="mt-3 h-11 px-4 md:h-10"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteOpen(true);
                      }}
                    >
                      Delete this pod…
                    </Button>
                  </>
                )}
              </section>
            ) : null}
          </div>
        </div>
      </main>

      <SiteFooter>
        <p>MTGPod · {pod.name} · settings for the owner of this pod.</p>
      </SiteFooter>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete this pod?"
        confirmLabel="Delete pod"
        busyLabel="Deleting…"
        busy={deleting}
        error={deleteError ?? undefined}
        onConfirm={() => void requestDeletion()}
        onCancel={() => {
          if (deleting) return;
          setDeleteOpen(false);
          setDeleteError(null);
        }}
      >
        {deletesAtOnce ? (
          <p>
            {pod.name} will be deleted at once. You are the only one in this pod, so there is no waiting period and
            nothing brings it back. Its games, its trophies and its figures stay on {PODS_BOARD_NAME}.
          </p>
        ) : (
          <>
            <p>
              {pod.name} is archived at once, and everyone who opens it will see that you asked for its deletion. Any
              owner can cancel until the pod is deleted.
            </p>
            <p>
              It is deleted {POD_DELETION_DAYS} days later, and nothing brings it back after that. Its games, its
              trophies and its figures stay on {PODS_BOARD_NAME}.
            </p>
          </>
        )}
      </ConfirmDialog>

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
        open={newInviteOpen}
        title="Make a new invite link?"
        confirmLabel="Make new link"
        busyLabel="Making…"
        busy={makingInvite}
        error={inviteError ?? undefined}
        onConfirm={() => void makeInviteLink()}
        onCancel={() => {
          if (makingInvite) return;
          setNewInviteOpen(false);
          setInviteError(null);
        }}
      >
        <p>The old invite link stops working at once, so everyone you sent it to needs the new one.</p>
        <p>This browser keeps the new link, and it can be copied from here at any time.</p>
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
