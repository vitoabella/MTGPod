import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";

import { CharacterPicker } from "@/components/character-picker";
import { AccentPicker } from "@/components/pod-skin-picker";
import { PodBanner, CharacterThumbnail } from "@/components/pod-banner";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { LevelTag } from "@/components/level-tag";
import { RateBar } from "@/components/rate-bar";
import { SectionHeading } from "@/components/section-heading";
import { ErrorPanel, LoadingPanel } from "@/components/status-panels";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { authHref } from "@/lib/auth-validation";
import { useSession } from "@/lib/auth-client";
import { playerPagePath } from "@/lib/claim-token";
import { roleDescription, roleLabel } from "@/lib/membership";
import { podBannerFigures } from "@/lib/pod-banner-view";
import { accentStyle, podSkinOf } from "@/lib/pod-skin";
import { podPath } from "@/lib/pod-view";
import { rateLabel, recordLine } from "@/lib/profile-view";
import {
  hasPlayerNameErrors,
  mapPlayerNameErrors,
  playerNameChanged,
  playerNameFromPlayer,
  playerNameRequest,
  validatePlayerName,
  type PlayerNameErrors,
  type PlayerNameValues,
} from "@/lib/player-page-view";
import { playTap } from "@/lib/sound";
import { useDocumentTitle } from "@/lib/use-document-title";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";
import type { BannerCharacter, MeResponse, PlayerSummary, PodMembership } from "@shared/api";
import { LIMITS } from "@shared/api";
import { progressFor } from "@shared/level";
import { CHARACTERS_BY_ID } from "@/lib/banner/characters";

type ProfileStatus = "loading" | "ready" | "signedOut" | "error";
type CharacterStatus = "idle" | "saving" | "saved" | "error";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";
const NUMERAL = "mt-1 font-display text-5xl leading-none";

/** The accent the character choices are previewed in: the look the design starts with. */
const PREVIEW_ACCENT = "gold";

export function ProfilePage() {
  const { data: session, isPending } = useSession();
  const reducedMotion = useReducedMotion();
  const [status, setStatus] = useState<ProfileStatus>("loading");
  const [profile, setProfile] = useState<MeResponse | null>(null);
  const [pageError, setPageError] = useState("");
  const [reload, setReload] = useState(0);
  const [characterStatus, setCharacterStatus] = useState<CharacterStatus>("idle");
  const [characterError, setCharacterError] = useState("");
  /** The pod whose "Edit name" form is open. One is open at a time. */
  const [editingSlug, setEditingSlug] = useState<string | null>(null);

  useDocumentTitle("My profile · MTGPod");

  useEffect(() => {
    if (isPending) return;
    if (!session?.user) {
      setStatus("signedOut");
      return;
    }

    const controller = new AbortController();
    setStatus("loading");
    setPageError("");

    (async () => {
      try {
        const response = await api.getMe(controller.signal);
        if (controller.signal.aborted) return;
        setProfile(response);
        setStatus("ready");
      } catch (error) {
        if (controller.signal.aborted) return;
        if (isApiRequestError(error) && error.code === "sign_in_required") {
          setStatus("signedOut");
          return;
        }
        setPageError(messageForError(error));
        setStatus("error");
      }
    })();

    return () => controller.abort();
  }, [session?.user, isPending, reload]);

  /** A character is saved as soon as it is chosen. */
  async function chooseCharacter(character: BannerCharacter | null) {
    if (!profile || characterStatus === "saving" || character === profile.character) return;
    setCharacterStatus("saving");
    setCharacterError("");
    try {
      await api.updateMyCharacter(character);
      setProfile((current) =>
        current
          ? {
              ...current,
              character,
              // Each pod's banner is drawn from its roster, so the claimed name in every pod takes the new character at once.
              pods: current.pods.map((membership) =>
                membership.player
                  ? {
                      ...membership,
                      player: { ...membership.player, character },
                      players: membership.players.map((entry) =>
                        entry.id === membership.player?.id ? { ...entry, character } : entry,
                      ),
                    }
                  : membership,
              ),
            }
          : current,
      );
      setCharacterStatus("saved");
      playTap();
    } catch (error) {
      setCharacterError(messageForError(error));
      setCharacterStatus("error");
    }
  }

  /** A saved name replaces the old one in its pod, on the page and in the pod's banner. */
  function nameSaved(slug: string, player: PlayerSummary) {
    setProfile((current) =>
      current
        ? {
            ...current,
            pods: current.pods.map((membership) =>
              membership.pod.slug === slug
                ? {
                    ...membership,
                    player,
                    players: membership.players.map((entry) => (entry.id === player.id ? player : entry)),
                  }
                : membership,
            ),
          }
        : current,
    );
  }

  if (status === "signedOut") {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
          <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "My profile" }]} className="mb-4" />
          <h1 className="font-display text-4xl leading-none md:text-5xl">My profile</h1>
          <div className="mt-5 border-2 border-foreground p-5">
            <h2 className="font-display text-2xl leading-none md:text-3xl">Sign in to see your profile</h2>
            <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">
              An account keeps your character, the names you have claimed and the pods you belong to. Reading a pod,
              its standings and its statistics needs no account.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" asChild>
                <Link to={authHref("signin", "/me")}>Sign in</Link>
              </Button>
              <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" asChild>
                <Link to={authHref("signup", "/me")}>Create an account</Link>
              </Button>
            </div>
          </div>
          <p className="mt-4 text-[15px] text-ink-soft">
            Have a personal link from a pod?{" "}
            <span className="text-foreground">Open it first, then sign in there.</span> It brings you back to the claim.
          </p>
        </main>
        <SiteFooter>
          <p>MTGPod · Accounts keep a character, claimed names and pod memberships.</p>
        </SiteFooter>
      </div>
    );
  }

  if (status === "loading" || status === "error" || !profile) {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6">
          {status === "error" ? (
            <ErrorPanel
              title="Your profile did not load"
              message={pageError}
              onRetry={() => setReload((current) => current + 1)}
            />
          ) : (
            <LoadingPanel label="Loading your profile" note="Reading your character, your pods and your record." />
          )}
        </main>
      </div>
    );
  }

  const name = profile.user.name;
  const characterLabel = profile.character ? (CHARACTERS_BY_ID.get(profile.character)?.label ?? "Shadow") : "Shadow";
  // The account's own level and title, over every pod it has a name in.
  const progress = progressFor(profile.experience, profile.ign);

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground" style={accentStyle(PREVIEW_ACCENT)}>
      <SiteHeader
        action={
          <Button variant="pixel-outline" size="lg" className="h-11 px-3 md:h-10" asChild>
            <Link to="/create">Create a pod</Link>
          </Button>
        }
      />

      <main id="content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "My profile" }]} className="mb-4" />
        <p className={LABEL}>Display name</p>
        <div className="mt-1 flex flex-wrap items-end gap-x-4 gap-y-2">
          <h1 className="font-display text-4xl leading-none break-words md:text-6xl">{name}</h1>
          <LevelTag progress={progress} />
        </div>
        <p className="mt-2 text-[15px] text-ink-soft">{profile.user.email}</p>

        <dl className="mt-3 flex flex-wrap items-baseline gap-x-5 gap-y-1 border-t-2 border-border pt-2 text-[15px] text-ink-soft">
          <div className="flex items-baseline gap-1.5">
            <dt className={LABEL}>IGN</dt>
            <dd className="tracking-wide text-foreground">
              {profile.ign ?? "Not chosen yet"}
            </dd>
          </div>
          <div className="flex items-baseline gap-1.5">
            <dt className={LABEL}>Title</dt>
            <dd className="text-foreground">{progress.title}</dd>
          </div>
          <div className="flex items-baseline gap-1.5">
            <dt className={LABEL}>Experience</dt>
            <dd className="text-foreground">{progress.points.toLocaleString("en-US")}</dd>
          </div>
          <div className="flex items-baseline gap-1.5">
            <dt className={LABEL}>Next level</dt>
            <dd>
              {progress.toNextLevel} to level {progress.level + 1}
            </dd>
          </div>
        </dl>

        <section aria-labelledby="profile-character-heading" className="mt-8">
          <SectionHeading id="profile-character-heading">Your character</SectionHeading>
          <div className="mt-4 grid gap-4 md:grid-cols-[10rem_minmax(0,1fr)]">
            <div className="border-2 border-border bg-background p-3">
              <CharacterThumbnail
                character={profile.character}
                accent={PREVIEW_ACCENT}
                className="mx-auto h-56 w-auto"
              />
              <p className={cn(LABEL, "mt-2 text-center text-foreground")}>{characterLabel}</p>
            </div>
            <div className="min-w-0">
              <p className="max-w-prose text-[15px] leading-relaxed text-ink-soft">
                Your character stands for you in the banner of every pod you have a name in. Only you can change it.
              </p>
              <p className="mt-1 max-w-prose text-[13px] leading-snug text-ink-faint">
                For now, choose one of the ready-made characters. A tool for creating your own character is coming.
              </p>
              <div className="mt-4">
                <CharacterPicker
                  idPrefix="profile-character"
                  character={profile.character}
                  accent={PREVIEW_ACCENT}
                  disabled={characterStatus === "saving"}
                  onChoose={(character) => void chooseCharacter(character)}
                />
              </div>
              <p role="status" className="mt-2 text-[13px] text-ink-faint">
                {characterStatus === "saving"
                  ? "Saving…"
                  : characterStatus === "saved"
                    ? "Your character is saved."
                    : null}
              </p>
              {characterStatus === "error" ? (
                <p role="alert" className={cn(FIELD_ERROR, "mt-2")}>
                  {characterError}
                </p>
              ) : null}
            </div>
          </div>
        </section>

        <section aria-labelledby="profile-pods-heading" className="mt-10">
          <SectionHeading
            id="profile-pods-heading"
            actions={
              <span className="text-[15px] text-ink-soft">
                {profile.pods.length} {profile.pods.length === 1 ? "pod" : "pods"}
              </span>
            }
          >
            Your pods
          </SectionHeading>

          {profile.pods.length === 0 ? (
            <div className="mt-4 border-2 border-border p-5">
              <h3 className="font-display text-2xl leading-none md:text-3xl">This account is not part of a pod yet</h3>
              <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">
                Open a personal link from a pod to claim your name there, or start a pod of your own. Each pod you join
                shows its banner here, with your character standing in it.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" asChild>
                  <Link to="/create">Create a pod</Link>
                </Button>
                <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" asChild>
                  <Link to="/demo">See the demo pod</Link>
                </Button>
              </div>
            </div>
          ) : (
            <ul aria-label="Pods this account belongs to" className="mt-4 border-t-2 border-foreground">
              {profile.pods.map((membership) => (
                <ProfilePodRow
                  key={membership.pod.slug}
                  membership={membership}
                  animate={!reducedMotion}
                  editing={editingSlug === membership.pod.slug}
                  onToggleEdit={() =>
                    setEditingSlug((current) => (current === membership.pod.slug ? null : membership.pod.slug))
                  }
                  onNameSaved={nameSaved}
                />
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="profile-record-heading" className="mt-10">
          <SectionHeading id="profile-record-heading">Your record</SectionHeading>
          <p className="mt-2 text-[15px] text-ink-soft">Every game recorded under a name you have claimed, in every pod.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="border-2 border-border p-3">
              <p className={LABEL}>Games</p>
              <p className={NUMERAL}>{profile.totals.games}</p>
            </div>
            <div className="border-2 border-border p-3">
              <p className={LABEL}>Wins</p>
              <p className={cn(NUMERAL, "text-[var(--pod-accent)]")}>{profile.totals.wins}</p>
            </div>
            <div className="border-2 border-border p-3">
              <p className={LABEL}>Win rate</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <RateBar value={profile.totals.rate} />
                <span className="text-[15px] text-ink-soft">{rateLabel(profile.totals.rate)}</span>
              </div>
            </div>
          </div>

          <ul aria-label="Your record in each pod" className="mt-3 border-t-2 border-foreground">
            {profile.pods.map((membership) => (
              <li
                key={membership.pod.slug}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b-2 border-border py-2.5"
              >
                {membership.player ? (
                  <Link
                    to={playerPagePath(membership.pod.slug, membership.player.id)}
                    className="text-base font-bold uppercase tracking-wide hover:underline hover:underline-offset-4"
                  >
                    {membership.player.name} <span className="font-normal normal-case tracking-normal">in</span>{" "}
                    {membership.pod.name}
                  </Link>
                ) : (
                  <span className="text-base font-bold uppercase tracking-wide">{membership.pod.name}</span>
                )}
                <span className="text-[15px] text-ink-soft">
                  {membership.record ? recordLine(membership.record) : "No roster name claimed yet"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <SiteFooter>
        <p>MTGPod · {name}&rsquo;s character, pods and record.</p>
      </SiteFooter>
    </div>
  );
}

/** One pod on My profile: its banner, the account's place in it, and the form for the name claimed there. */
function ProfilePodRow({
  membership,
  animate,
  editing,
  onToggleEdit,
  onNameSaved,
}: {
  membership: PodMembership;
  animate: boolean;
  /** True while this pod's "Edit name" form is open. */
  editing: boolean;
  onToggleEdit: () => void;
  onNameSaved: (slug: string, player: PlayerSummary) => void;
}) {
  const { pod, player, players, record, role } = membership;
  const skin = podSkinOf(pod);
  const podLink = podPath(pod.slug);

  return (
    <li className="border-b-2 border-border py-4">
      <Link
        to={podLink}
        aria-label={`Open ${pod.name}`}
        className="block focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
      >
        <PodBanner
          scene={pod.banner.scene}
          figures={podBannerFigures(players, skin)}
          animate={animate}
          shape="strip"
          name={pod.name}
          className="border-2 border-border"
        />
      </Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link
              to={podLink}
              className="text-base font-bold uppercase tracking-wide hover:underline hover:underline-offset-4"
            >
              {pod.name}
            </Link>
            <span className="border border-border px-1.5 py-0.5 text-[13px] font-bold uppercase tracking-[0.06em] text-ink-soft">
              {role ? roleLabel(role) : "No role"}
            </span>
            {pod.isPrivate ? (
              <span className="text-[13px] uppercase tracking-[0.06em] text-ink-faint">Private</span>
            ) : null}
          </div>
          <p className="mt-1 text-[15px] text-ink-soft">
            {role
              ? roleDescription(role)
              : "This account claimed a roster name here, without a pod role."}
          </p>
          <p className="mt-1 text-[15px] text-ink-soft">
            {player ? (
              <>
                Your name here:{" "}
                <Link
                  to={playerPagePath(pod.slug, player.id)}
                  className="font-bold text-foreground underline underline-offset-4"
                >
                  {player.name}
                </Link>
                {record ? <span className="text-ink-faint"> · {recordLine(record)}</span> : null}
              </>
            ) : (
              <span className="text-ink-faint">
                No roster name claimed yet. Ask the pod&rsquo;s owner for a personal link.
              </span>
            )}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {player ? (
            <Button
              variant="pixel-outline"
              size="lg"
              className="h-11 px-3 md:h-10"
              aria-expanded={editing}
              onClick={onToggleEdit}
            >
              {editing ? "Close" : "Edit name"}
            </Button>
          ) : null}
          <Button variant="pixel-outline" size="lg" className="h-11 px-3 md:h-10" asChild>
            <Link to={podLink}>Open pod</Link>
          </Button>
        </div>
      </div>
      {editing && player ? (
        <PlayerNameForm
          membership={membership}
          player={player}
          onSaved={(saved) => onNameSaved(pod.slug, saved)}
          onClose={onToggleEdit}
        />
      ) : null}
    </li>
  );
}

/** The line and the accent of the name this account claimed in one pod. */
function PlayerNameForm({
  membership,
  player,
  onSaved,
  onClose,
}: {
  membership: PodMembership;
  /** The name this account claimed in the pod. The form is only mounted for a pod that has one. */
  player: PlayerSummary;
  onSaved: (player: PlayerSummary) => void;
  onClose: () => void;
}) {
  const podAccent = podSkinOf(membership.pod).accent;
  const [values, setValues] = useState<PlayerNameValues>(() => playerNameFromPlayer(player));
  const [errors, setErrors] = useState<PlayerNameErrors>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const changed = playerNameChanged(values, player);

  function patch(next: Partial<PlayerNameValues>) {
    setValues((current) => ({ ...current, ...next }));
    setSaved(false);
    setErrors((current) => ({ ...current, tagline: undefined, accent: undefined, form: undefined }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !changed) return;

    const found = validatePlayerName(values);
    if (hasPlayerNameErrors(found)) {
      setErrors(found);
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      const response = await api.updatePlayerPage(membership.pod.slug, player.id, playerNameRequest(values));
      onSaved(response.player);
      setValues(playerNameFromPlayer(response.player));
      setSaved(true);
      playTap();
    } catch (error) {
      if (isApiRequestError(error) && Object.keys(error.fields).length > 0) {
        setErrors(mapPlayerNameErrors(error.fields));
      } else {
        setErrors({ form: messageForError(error) });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={save}
      noValidate
      style={accentStyle(podAccent)}
      className="mt-3 border-2 border-foreground bg-background p-3 md:p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className={LABEL}>
          Your name in {membership.pod.name}
        </h3>
        <p className="text-[13px] text-ink-faint">A line and an accent for your player page in this pod.</p>
      </div>

      <div className="mt-3 space-y-2">
        <label htmlFor={`profile-name-${player.id}-tagline`} className={LABEL}>
          A line for the page <span className="font-normal normal-case tracking-normal text-ink-faint">(optional)</span>
        </label>
        <input
          id={`profile-name-${player.id}-tagline`}
          type="text"
          value={values.tagline}
          maxLength={LIMITS.playerTagline}
          onChange={(event) => patch({ tagline: event.target.value })}
          aria-invalid={Boolean(errors.tagline)}
          aria-describedby={errors.tagline ? `profile-name-${player.id}-tagline-error` : undefined}
          className={cn(FIELD, errors.tagline && "border-destructive")}
          placeholder="A motto, a running joke, a short line"
        />
        {errors.tagline ? (
          <p id={`profile-name-${player.id}-tagline-error`} className={FIELD_ERROR}>
            {errors.tagline}
          </p>
        ) : null}
      </div>

      <div className="mt-4">
        <AccentPicker
          idPrefix={`profile-name-${player.id}`}
          value={values.accent}
          podAccent={podAccent}
          allowInherit
          note="The accent colors the wins figure and the section names on your player page in this pod, and your character's clothes in its banner."
          onChange={(accent) => patch({ accent })}
        />
      </div>

      {errors.accent ? <p className={cn(FIELD_ERROR, "mt-2")}>{errors.accent}</p> : null}
      {errors.form ? (
        <p role="alert" className={cn(FIELD_ERROR, "mt-2")}>
          {errors.form}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-end gap-3 border-t-2 border-border pt-4">
        <p role="status" className="mr-auto text-[13px] text-ink-faint">
          {saved ? "Your name is saved." : changed ? "Unsaved changes." : "Everything here is saved."}
        </p>
        <Button type="button" variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" onClick={onClose}>
          Close
        </Button>
        <Button type="submit" variant="pixel-accent" size="lg" className="h-11 px-4 md:h-10" disabled={saving || !changed}>
          {saving ? "Saving…" : "Save name"}
        </Button>
      </div>
    </form>
  );
}
