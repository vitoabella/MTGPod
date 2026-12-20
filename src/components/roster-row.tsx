/**
 * The rows of the "Players & members" section of the pod settings. The
 * roster, its claimed names and the pod's members are one list: each name
 * stands with its portrait, the account behind it once it is claimed, and the
 * role that account holds. A name nobody has claimed offers the way to invite
 * its owner instead, and an account with no name yet stands under the names.
 */
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

import { NameTag } from "@/components/name-tag";
import { PlayerFace } from "@/components/player-face";
import { PixelSelect } from "@/components/pixel-select";
import { QuietAction } from "@/components/quiet-action";
import { Button } from "@/components/ui/button";
import { isApiRequestError, messageForError } from "@/lib/api";
import { canManageMember, memberManageNote, POD_ROLES, roleLabel } from "@/lib/membership";
import { mapPlayerSettingsErrors, playerRenameChanged, playerRenameError } from "@/lib/pod-settings";
import { resolveAccent } from "@/lib/pod-skin";
import { cn } from "@/lib/utils";
import { accountIdForDisplay } from "@shared/account-name";
import { CLAIM_LINK_MINUTES } from "@shared/claim-link";
import { LIMITS, type PlayerSummary, type PodAccent, type PodMember, type PodRole } from "@shared/api";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";
const ACTION = "h-11 px-3 md:h-10";
const ROLE_OPTIONS = POD_ROLES.map((role) => ({ value: role, label: roleLabel(role) }));
const IDENTITY = "flex min-w-0 flex-1 basis-64 items-start gap-3";
const CONTROLS = "flex flex-wrap items-center gap-2";

export type RosterRowProps = {
  player: PlayerSummary;
  /** The account that claimed the name, or null while nobody has or the members are still being read. */
  member: PodMember | null;
  /** Every name on the roster, so a new name cannot repeat one of them. */
  players: readonly PlayerSummary[];
  podAccent: PodAccent;
  /** The signed-in account's id: its own row is marked and holds no controls over the account. */
  currentUserId: string | null | undefined;
  /** True while a change to any member's role is in flight. */
  memberBusy: boolean;
  /** True while this name is being removed. */
  removing: boolean;
  /** The page's decision to offer removal, from the played-player checks. */
  canRemove: boolean;
  /** Ask this row to open its name field in focus, for a refused removal. */
  renameFocus: boolean;
  /** The API's message after a refused removal, shown with the rename offer. */
  renameNotice: string | null;
  onRenameFocusDone: () => void;
  onRename: (name: string) => Promise<void>;
  onRoleChange: (role: PodRole) => void;
  /**
   * Makes a personal link for the name and copies it, so it can be sent at
   * once. Only a name nobody has claimed offers it; while its result stands
   * under the row, the same press closes it.
   */
  onInvite: () => void;
  /** True while this name's personal link is being made. */
  inviting: boolean;
  /** True while the result of this name's invite stands under the row. */
  inviteOpen: boolean;
  onUnlink: () => void;
  onRemove: () => void;
  /** What stands under the row when it is open: the invite panel of a name nobody has claimed. */
  children?: ReactNode;
};

export function RosterRow({
  player,
  member,
  players,
  podAccent,
  currentUserId,
  memberBusy,
  removing,
  canRemove,
  renameFocus,
  renameNotice,
  onRenameFocusDone,
  onRename,
  onRoleChange,
  onInvite,
  inviting,
  inviteOpen,
  onUnlink,
  onRemove,
  children,
}: RosterRowProps) {
  const nameRef = useRef<HTMLInputElement>(null);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(player.name);
  const [errors, setErrors] = useState<{ name?: string; form?: string }>({});
  const [savingName, setSavingName] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  // A name saved elsewhere, or a rename the page asks for, opens on the name as it stands.
  useEffect(() => {
    setName(player.name);
  }, [player.id, player.name]);

  useEffect(() => {
    if (!renameFocus) return;
    setRenaming(true);
  }, [renameFocus]);

  useEffect(() => {
    if (!renameFocus || !renaming || !nameRef.current) return;
    nameRef.current.scrollIntoView({ block: "nearest" });
    nameRef.current.focus();
    nameRef.current.select();
    onRenameFocusDone();
  }, [renameFocus, renaming, onRenameFocusDone]);

  const rowBusy = removing || savingName;
  const nameUnchanged = !playerRenameChanged(name, player);
  const isYou = member !== null && member.userId === currentUserId;

  function openRename() {
    setName(player.name);
    setErrors({});
    setSavedMessage(null);
    setRenaming(true);
  }

  async function submitRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rowBusy) return;

    const problem = playerRenameError(name, players, player.id);
    if (problem) {
      setErrors({ name: problem });
      return;
    }
    if (nameUnchanged) return;

    setErrors({});
    setSavedMessage(null);
    setSavingName(true);
    try {
      await onRename(name.trim());
      setSavedMessage("Name saved.");
      setRenaming(false);
    } catch (error) {
      if (isApiRequestError(error) && Object.keys(error.fields).length > 0) {
        setErrors(mapPlayerSettingsErrors(error.fields));
      } else {
        setErrors({ form: messageForError(error) });
      }
    } finally {
      setSavingName(false);
    }
  }

  return (
    <li className="border-b-2 border-border py-4">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className={IDENTITY}>
          <PlayerFace player={player} accent={resolveAccent(player.accent, podAccent)} />
          <div className="min-w-0 pt-0.5">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-bold uppercase tracking-wide">
              <span className="break-words">{player.name}</span>
              {player.creator ? <NameTag>Creator</NameTag> : null}
              {isYou ? <NameTag>You</NameTag> : null}
            </p>
            {member ? (
              <>
                <p className="mt-1 break-words text-[15px] leading-snug text-foreground">
                  {member.accountId ? accountIdForDisplay(member.accountId) : "No account ID yet"}
                </p>
                {member.email ? (
                  <p className="break-words text-[13px] leading-snug text-ink-faint">{member.email}</p>
                ) : null}
              </>
            ) : (
              <p className="mt-1 text-[15px] leading-snug text-ink-soft">
                {player.claimed ? "Claimed by an account." : player.creator ? "The creator's own name." : "Not claimed yet."}
              </p>
            )}
          </div>
        </div>

        <div className={CONTROLS}>
          {!player.claimed ? (
            <Button
              variant="pixel-outline"
              size="lg"
              className={ACTION}
              aria-expanded={inviteOpen}
              onClick={onInvite}
              disabled={inviting}
            >
              {inviting ? "Inviting…" : inviteOpen ? "Close" : "Invite"}
              <span className="sr-only"> {player.name} to claim their name</span>
            </Button>
          ) : null}
          {member ? (
            canManageMember(member, currentUserId) ? (
              <PixelSelect
                id={`member-role-${member.userId}`}
                ariaLabel={`Role for ${player.name}`}
                value={member.role}
                options={ROLE_OPTIONS}
                onChange={(value) => onRoleChange(value as PodRole)}
                disabled={memberBusy}
                className="w-32"
              />
            ) : (
              <span className="flex min-h-10 flex-wrap items-center gap-2">
                <NameTag>{roleLabel(member.role)}</NameTag>
                <span className="max-w-[16rem] text-[13px] leading-snug text-ink-faint">
                  {memberManageNote(member, currentUserId)}
                </span>
              </span>
            )
          ) : null}

          {player.claimed ? (
            <QuietAction onClick={onUnlink} disabled={rowBusy}>
              Unlink
              <span className="sr-only"> {player.name} from its account</span>
            </QuietAction>
          ) : null}

          <QuietAction onClick={openRename} disabled={rowBusy}>
            Rename<span className="sr-only"> {player.name}</span>
          </QuietAction>
          {canRemove ? (
            <QuietAction onClick={onRemove} disabled={rowBusy}>
              Remove<span className="sr-only"> {player.name}</span>
            </QuietAction>
          ) : null}
        </div>
      </div>

      {renaming ? (
        <form onSubmit={submitRename} noValidate className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1 space-y-1.5">
            <label htmlFor={`settings-name-${player.id}`} className={LABEL}>
              New name<span className="sr-only"> for {player.name}</span>
            </label>
            <input
              ref={nameRef}
              id={`settings-name-${player.id}`}
              type="text"
              value={name}
              maxLength={LIMITS.playerName}
              onChange={(event) => {
                setName(event.target.value);
                setSavedMessage(null);
                setErrors((current) => ({ ...current, name: undefined, form: undefined }));
              }}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? `settings-name-error-${player.id}` : undefined}
              className={cn(FIELD, errors.name && "border-destructive")}
            />
            {errors.name ? (
              <p id={`settings-name-error-${player.id}`} className={FIELD_ERROR}>
                {errors.name}
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 gap-2 sm:pt-[1.65rem]">
            <Button
              type="submit"
              variant="pixel-outline"
              size="lg"
              className={ACTION}
              disabled={rowBusy || nameUnchanged}
            >
              {savingName ? "Saving…" : "Save name"}
              <span className="sr-only"> for {player.name}</span>
            </Button>
            <Button
              type="button"
              variant="pixel-outline"
              size="lg"
              className={ACTION}
              onClick={() => {
                setRenaming(false);
                setErrors({});
              }}
              disabled={savingName}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      {children}

      {renameNotice ? (
        <p role="alert" className={cn(FIELD_ERROR, "mt-3")}>
          {renameNotice}
        </p>
      ) : null}
      {errors.form ? (
        <p role="alert" className={cn(FIELD_ERROR, "mt-3")}>
          {errors.form}
        </p>
      ) : null}
      {savedMessage ? (
        <p role="status" className="mt-3 text-[13px] text-ink-faint">
          {savedMessage}
        </p>
      ) : null}
    </li>
  );
}

export type MemberRowProps = {
  member: PodMember;
  podAccent: PodAccent;
  currentUserId: string | null | undefined;
  /** True while a change to any member's role is in flight. */
  memberBusy: boolean;
  /** True while this member is being removed. */
  removing: boolean;
  onRoleChange: (role: PodRole) => void;
  onRemove: () => void;
};

/** An account of the pod that has claimed no roster name yet: it stands under the names, with its role. */
export function MemberRow({ member, podAccent, currentUserId, memberBusy, removing, onRoleChange, onRemove }: MemberRowProps) {
  const isYou = member.userId === currentUserId;
  const manageable = canManageMember(member, currentUserId);

  return (
    <li className="border-b-2 border-border py-4">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className={IDENTITY}>
          <PlayerFace player={{ card: null }} accent={podAccent} />
          <div className="min-w-0 pt-0.5">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-bold uppercase tracking-wide">
              <span className="break-words">{member.name}</span>
              {isYou ? <NameTag>You</NameTag> : null}
            </p>
            <p className="mt-1 break-words text-[15px] leading-snug text-foreground">
              {member.accountId ? accountIdForDisplay(member.accountId) : "No account ID yet"}
            </p>
            {member.email ? (
              <p className="break-words text-[13px] leading-snug text-ink-faint">{member.email}</p>
            ) : null}
            <p className="mt-1 text-[15px] leading-snug text-ink-faint">No roster name claimed yet.</p>
          </div>
        </div>
        <div className={CONTROLS}>
          {manageable ? (
            <>
              <PixelSelect
                id={`member-role-${member.userId}`}
                ariaLabel={`Role for ${member.name}`}
                value={member.role}
                options={ROLE_OPTIONS}
                onChange={(value) => onRoleChange(value as PodRole)}
                disabled={memberBusy}
                className="w-32"
              />
              <QuietAction onClick={onRemove} disabled={memberBusy || removing}>
                Remove<span className="sr-only"> {member.name}</span>
              </QuietAction>
            </>
          ) : (
            <span className="flex min-h-10 flex-wrap items-center gap-2">
              <NameTag>{roleLabel(member.role)}</NameTag>
              <span className="max-w-[16rem] text-[13px] leading-snug text-ink-faint">
                {memberManageNote(member, currentUserId)}
              </span>
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

export type ClaimInvitePanelProps = {
  player: PlayerSummary;
  /** The personal link made for this name, which is shown once. */
  link: { url: string } | null;
  copyState: "idle" | "copied" | "failed";
  /** The API's refusal to make a link for this name. */
  error: string | null;
  onCopyLink: (url: string) => void;
  onDone: () => void;
};

/**
 * What stands under a name once Invite was pressed: its personal link was
 * made at once and copied. The link lets one account claim the name, it works
 * once, and it stops working after a few minutes. When the browser would not
 * copy it, the link itself is shown, to copy by hand.
 */
export function ClaimInvitePanel({ player, link, copyState, error, onCopyLink, onDone }: ClaimInvitePanelProps) {
  const howItWorks = `It lets one account claim the name ${player.name}, it works once, and it stops working after ${CLAIM_LINK_MINUTES} minutes.`;

  return (
    <div className="mt-3 border-2 border-foreground p-3">
      {error ? (
        <p role="alert" className={FIELD_ERROR}>
          {error}
        </p>
      ) : null}
      {link ? (
        <>
          {copyState === "copied" ? (
            <p role="status" className="text-[15px] leading-relaxed">
              Copied. Send the link to {player.name} and to nobody else. {howItWorks}
            </p>
          ) : (
            <>
              <p role="status" className="text-[15px] leading-relaxed">
                The browser would not copy it. Select the link and copy it by hand, then send it to {player.name} and
                to nobody else. {howItWorks}
              </p>
              <textarea
                readOnly
                rows={3}
                aria-label={`Personal link for ${player.name}`}
                value={link.url}
                onFocus={(event) => event.currentTarget.select()}
                className="mt-2 block w-full resize-none break-all border-2 border-border bg-background px-2 py-2 text-[15px] leading-snug text-ink-soft"
              />
            </>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="pixel-outline" size="lg" className={ACTION} onClick={() => onCopyLink(link.url)}>
              Copy link
            </Button>
            <Button variant="pixel-outline" size="lg" className={ACTION} onClick={onDone}>
              Done
            </Button>
          </div>
        </>
      ) : null}
    </div>
  );
}
