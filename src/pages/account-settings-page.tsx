/**
 * Settings: the account's profile facts, its privacy settings and the ways it
 * signs in. The page sits behind the identity guard, like My profile, and is
 * dressed in the default gold.
 *
 * The privacy settings are saved together. The password is changed through
 * the sign-in service, which also signs out every other device at the same
 * time. When Google sign-in is connected on the site, the Google panel can
 * link a Google account and says whether one is linked already; until then
 * it says Google is not connected and its action is disabled.
 */
import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { SectionHeading } from "@/components/section-heading";
import { ErrorPanel, LoadingPanel } from "@/components/status-panels";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { useAccountSummary } from "@/lib/account-summary";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { authClient, useSession } from "@/lib/auth-client";
import {
  authHref,
  googleAuthErrorMessage,
  googleLinkReturnUrl,
  mapAuthError,
  passwordChangeMessage,
  validatePassword,
  validatePasswordConfirmation,
  type AuthErrorLike,
} from "@/lib/auth-validation";
import { accentStyle } from "@/lib/pod-skin";
import { useSite } from "@/lib/site";
import { playSaveChime } from "@/lib/sound";
import { useDocumentTitle } from "@/lib/use-document-title";
import {
  LIMITS,
  type AccountSettings,
  type ProfileVisibility,
  type StatsVisibility,
} from "@shared/api";
import { accountIdForDisplay } from "@shared/account-name";

type SettingsStatus = "loading" | "ready" | "signedOut" | "error";

/** The accent every account page wears: the look the design starts with. */
const SETTINGS_ACCENT = "gold";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";
/** One choice or one switch: a bordered row that takes the gold frame while it is chosen. */
const CHOICE = "flex min-h-11 cursor-pointer items-start gap-3 border-2 border-border p-3 has-[:checked]:border-gold has-[:checked]:bg-gold/10";
const SECTION = "mt-10 border-t-2 border-border pt-8";

/** Who may open the profile, each choice with the line that says what it means. */
export const PROFILE_VISIBILITY_CHOICES: readonly {
  value: ProfileVisibility;
  label: string;
  note: string;
}[] = [
  { value: "everyone", label: "Everyone", note: "Anyone may open your profile." },
  { value: "pods", label: "My pods", note: "Only players who are in one of your pods may open it." },
];

/** Who may see the extended stats, each choice with the line that says what it means. */
export const STATS_VISIBILITY_CHOICES: readonly {
  value: StatsVisibility;
  label: string;
  note: string;
}[] = [
  {
    value: "everyone",
    label: "Everyone",
    note: "Anyone who opens your profile sees your record in each pod.",
  },
  {
    value: "pods",
    label: "My pods",
    note: "Only players who are in one of your pods see it.",
  },
  {
    value: "private",
    label: "Only me",
    note: "Only you see it. Everyone else sees your card and your pods.",
  },
];

type PasswordErrors = { current?: string; next?: string; confirm?: string; form?: string };

export function AccountSettingsPage() {
  const { data: session, isPending } = useSession();
  const [searchParams] = useSearchParams();
  const { site } = useSite();
  const googleSignIn = site.googleSignIn;
  // The account's ID, already read for the top bar; asking again costs no request.
  const summary = useAccountSummary(Boolean(session?.user));
  const [status, setStatus] = useState<SettingsStatus>("loading");
  const [settings, setSettings] = useState<AccountSettings | null>(null);
  const [savedSettings, setSavedSettings] = useState<AccountSettings | null>(null);
  const [pageError, setPageError] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [reload, setReload] = useState(0);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [passwordErrors, setPasswordErrors] = useState<PasswordErrors>({});
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordChanged, setPasswordChanged] = useState(false);
  const [signingOutEverywhere, setSigningOutEverywhere] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  /** Whether the signed-in account has a Google account linked; null while it is being read. */
  const [googleLinked, setGoogleLinked] = useState<boolean | null>(null);
  const [googleCheckFailed, setGoogleCheckFailed] = useState(false);
  const [linkingGoogle, setLinkingGoogle] = useState(false);
  const [googleLinkError, setGoogleLinkError] = useState("");

  useDocumentTitle("Settings · MTGPod");

  // A Google link that came back with an error in the address says so in the
  // Google panel.
  const googleErrorParam = searchParams.get("error");
  useEffect(() => {
    const message = googleAuthErrorMessage(googleErrorParam, "link");
    if (message) setGoogleLinkError(message);
  }, [googleErrorParam]);

  // When Google is connected, read the account's linked accounts so the panel
  // can say whether Google is already linked.
  useEffect(() => {
    if (!googleSignIn || !session?.user) return;
    let cancelled = false;
    setGoogleLinked(null);
    setGoogleCheckFailed(false);
    void authClient
      .listAccounts()
      .then((answer) => {
        if (cancelled) return;
        if (answer.error) {
          setGoogleCheckFailed(true);
          return;
        }
        const accounts = Array.isArray(answer.data) ? answer.data : [];
        setGoogleLinked(accounts.some((account) => account.providerId === "google"));
      })
      .catch(() => {
        if (!cancelled) setGoogleCheckFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [googleSignIn, session?.user]);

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
        const answer = await api.getMySettings(controller.signal);
        if (controller.signal.aborted) return;
        setSettings(answer.settings);
        setSavedSettings(answer.settings);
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

  /** A changed setting puts the form back to unsaved, and clears what a refused save said. */
  function patch(change: Partial<AccountSettings>) {
    setSettings((current) => (current ? { ...current, ...change } : current));
    setSaved(false);
    setFormError("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || settings === null) return;

    setSaving(true);
    setFormError("");
    try {
      const answer = await api.updateMySettings(settings);
      setSettings(answer);
      setSavedSettings(answer);
      setSaved(true);
      playSaveChime();
    } catch (error) {
      setFormError(
        isApiRequestError(error) && Object.keys(error.fields).length > 0
          ? Object.values(error.fields)[0] ?? messageForError(error)
          : messageForError(error),
      );
    } finally {
      setSaving(false);
    }
  }

  /**
   * Changes the password. The sign-in service is asked to sign out every
   * other device at the same time, so a password changed because it leaked
   * closes the door behind it.
   */
  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (changingPassword) return;

    const found: PasswordErrors = {
      current: currentPassword ? undefined : "Enter your current password.",
      next: validatePassword(newPassword),
      confirm: validatePasswordConfirmation(newPassword, confirmation),
    };
    if (Object.values(found).some(Boolean)) {
      setPasswordErrors(found);
      return;
    }

    setChangingPassword(true);
    setPasswordErrors({});
    setPasswordChanged(false);
    try {
      const answer = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });
      if (answer.error) {
        setPasswordErrors({ form: passwordChangeMessage(answer.error as AuthErrorLike) });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmation("");
      setPasswordChanged(true);
      playSaveChime();
    } catch (error) {
      setPasswordErrors({ form: passwordChangeMessage(error as AuthErrorLike) });
    } finally {
      setChangingPassword(false);
    }
  }

  /**
   * Sends the signed-in account to Google to link the Google account with the
   * same email. Google returns to this page, which reads the linked accounts
   * again, or brings the reason back in the address.
   */
  async function linkGoogle() {
    if (linkingGoogle) return;
    setLinkingGoogle(true);
    setGoogleLinkError("");
    try {
      const returnUrl = googleLinkReturnUrl();
      const answer = await authClient.linkSocial({
        provider: "google",
        callbackURL: returnUrl,
        errorCallbackURL: returnUrl,
      });
      if (answer.error) {
        const code = (answer.error as AuthErrorLike).code;
        setGoogleLinkError(
          (code ? googleAuthErrorMessage(code, "link") : undefined) ??
            mapAuthError(answer.error as AuthErrorLike).message,
        );
        setLinkingGoogle(false);
      }
    } catch {
      setGoogleLinkError("Google account linking could not start. Check your connection, then try again.");
      setLinkingGoogle(false);
    }
  }

  /**
   * Signs out every device, this one included: the sign-in service forgets
   * every session, and a full load leaves nothing of the account on screen.
   */
  async function signOutEverywhere() {
    if (signingOutEverywhere) return;
    setSigningOutEverywhere(true);
    setSignOutError("");
    try {
      const answer = await authClient.revokeSessions();
      if (answer.error) {
        setSignOutError(passwordChangeMessage(answer.error as AuthErrorLike));
        setSigningOutEverywhere(false);
        return;
      }
      window.location.assign("/");
    } catch (error) {
      setSignOutError(passwordChangeMessage(error as AuthErrorLike));
      setSigningOutEverywhere(false);
    }
  }

  if (status === "signedOut") {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
          <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Settings" }]} className="mb-4" />
          <h1 className="font-display text-4xl leading-none md:text-5xl">Settings</h1>
          <div className="mt-5 border-2 border-foreground p-5">
            <h2 className="font-display text-2xl leading-none md:text-3xl">Sign in to see your settings</h2>
            <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">
              Settings belong to an account. Reading a pod, its standings and its statistics needs no account.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" asChild>
                <Link to={authHref("signin", "/me/settings")}>Sign in</Link>
              </Button>
              <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" asChild>
                <Link to={authHref("signup", "/me/settings")}>Create an account</Link>
              </Button>
            </div>
          </div>
        </main>
        <SiteFooter>
          <p>MTGPod · Settings belong to one account.</p>
        </SiteFooter>
      </div>
    );
  }

  if (status !== "ready" || settings === null || savedSettings === null) {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6">
          {status === "error" ? (
            <ErrorPanel
              title="Your settings did not load"
              message={pageError}
              onRetry={() => setReload((current) => current + 1)}
            />
          ) : (
            <LoadingPanel label="Loading your settings" note="Reading your account's settings." />
          )}
        </main>
      </div>
    );
  }

  const changed = !sameSettings(settings, savedSettings);
  const identity = summary.profile?.identity ?? null;
  const email = session?.user.email ?? "";

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground" style={accentStyle(SETTINGS_ACCENT)}>
      <SiteHeader />

      <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Settings" }]} className="mb-4" />
        <h1 className="font-display text-4xl leading-none md:text-5xl">Settings</h1>

        <section aria-labelledby="settings-profile-heading" className="mt-8">
          <SectionHeading id="settings-profile-heading">Profile</SectionHeading>
          {identity ? (
            <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
              <dt className={LABEL}>Account ID</dt>
              <dd className="break-all text-base text-foreground">{accountIdForDisplay(identity.accountId)}</dd>
              <dt className={LABEL}>Email</dt>
              <dd className="break-all text-base text-foreground">{email}</dd>
            </dl>
          ) : (
            <p className="mt-4 text-[15px] text-ink-soft">Reading your account…</p>
          )}
          <p className="mt-4 text-[15px] text-ink-soft">
            <Link
              to="/me"
              className="font-bold uppercase tracking-[0.06em] text-foreground underline underline-offset-4 hover:no-underline"
            >
              Change your names and your card on My profile
            </Link>
          </p>
        </section>

        <section aria-labelledby="settings-privacy-heading" className={SECTION}>
          <SectionHeading id="settings-privacy-heading">Privacy</SectionHeading>

          <form onSubmit={save} noValidate className="mt-4 space-y-5">
            <Choices
              name="settings-profile-visibility"
              legend="Who can open your profile?"
              choices={PROFILE_VISIBILITY_CHOICES}
              value={settings.profileVisibility}
              onChoose={(profileVisibility) => patch({ profileVisibility })}
            />

            <label className={CHOICE}>
              <input
                type="checkbox"
                className="pixel-check mt-0.5"
                checked={settings.showPods}
                onChange={(event) => patch({ showPods: event.target.checked })}
              />
              <span className="min-w-0 text-base leading-snug">
                <span className="font-bold uppercase tracking-wide">Show the pods you are in</span>
                <span className="mt-0.5 block text-[15px] text-ink-soft">
                  Your profile lists each pod you have a name in. You always see them yourself.
                </span>
              </span>
            </label>

            <Choices
              name="settings-stats-visibility"
              legend="Who can see your extended stats?"
              note="Your extended stats are your record in each pod and your win rate. The figures on your player card are always shown."
              choices={STATS_VISIBILITY_CHOICES}
              value={settings.statsVisibility}
              onChoose={(statsVisibility) => patch({ statsVisibility })}
            />

            {formError ? (
              <p role="alert" className={FIELD_ERROR}>
                {formError}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-end gap-3 border-t-2 border-border pt-4">
              <p role="status" className="mr-auto text-[13px] text-ink-faint">
                {saved ? "Your settings are saved." : changed ? "Unsaved changes." : "Everything here is saved."}
              </p>
              <Button
                type="submit"
                variant="pixel-accent"
                size="lg"
                className="h-11 px-4 md:h-10"
                disabled={saving || !changed}
              >
                {saving ? "Saving…" : "Save settings"}
              </Button>
            </div>
          </form>
        </section>

        <section aria-labelledby="settings-signin-heading" className={SECTION}>
          <SectionHeading id="settings-signin-heading">Sign-in</SectionHeading>

          <form onSubmit={changePassword} noValidate className="mt-6 space-y-4">
            <h3 className="font-display text-2xl leading-none md:text-3xl">Password</h3>
            <div className="grid gap-4 md:grid-cols-3">
              <PasswordField
                id="settings-current-password"
                label="Current password"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                error={passwordErrors.current}
                onChange={(value) => {
                  setCurrentPassword(value);
                  setPasswordErrors((current) => ({ ...current, current: undefined, form: undefined }));
                  setPasswordChanged(false);
                }}
              />
              <PasswordField
                id="settings-new-password"
                label="New password"
                type="password"
                autoComplete="new-password"
                hint={`At least ${LIMITS.passwordMin} characters.`}
                value={newPassword}
                error={passwordErrors.next}
                onChange={(value) => {
                  setNewPassword(value);
                  setPasswordErrors((current) => ({ ...current, next: undefined, confirm: undefined, form: undefined }));
                  setPasswordChanged(false);
                }}
              />
              <PasswordField
                id="settings-confirm-password"
                label="Confirm new password"
                type="password"
                autoComplete="new-password"
                value={confirmation}
                error={passwordErrors.confirm}
                onChange={(value) => {
                  setConfirmation(value);
                  setPasswordErrors((current) => ({ ...current, confirm: undefined, form: undefined }));
                  setPasswordChanged(false);
                }}
              />
            </div>

            {passwordErrors.form ? (
              <p role="alert" className={FIELD_ERROR}>
                {passwordErrors.form}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-end gap-3 border-t-2 border-border pt-4">
              <p role="status" className="mr-auto text-[13px] text-ink-faint">
                {passwordChanged ? "Your password is changed, and other devices have been signed out." : ""}
              </p>
              <Button
                type="submit"
                variant="pixel"
                size="lg"
                className="h-11 px-4 md:h-10"
                disabled={changingPassword}
              >
                {changingPassword ? "Changing…" : "Change password"}
              </Button>
            </div>
          </form>

          <div className="mt-8 border-2 border-border p-4">
            <h3 className="font-display text-2xl leading-none md:text-3xl">Google account</h3>
            {!googleSignIn ? (
              <>
                <p className="mt-2 text-[15px] leading-snug text-ink-soft">
                  Google sign-in is not connected on this site yet, so there is no Google account to link.
                </p>
                <Button variant="pixel-outline" size="lg" className="mt-3 h-11 px-4 md:h-10" disabled>
                  Link a Google account
                </Button>
              </>
            ) : googleLinked === null && !googleCheckFailed ? (
              <>
                <p className="mt-2 text-[15px] leading-snug text-ink-soft">
                  Checking whether a Google account is linked…
                </p>
                <Button variant="pixel-outline" size="lg" className="mt-3 h-11 px-4 md:h-10" disabled>
                  Link a Google account
                </Button>
              </>
            ) : googleLinked ? (
              <>
                <p className="mt-2 text-[15px] leading-snug text-ink-soft">
                  This account is linked to Google. You can sign in with Google.
                </p>
                <Button variant="pixel-outline" size="lg" className="mt-3 h-11 px-4 md:h-10" disabled>
                  Google account linked
                </Button>
              </>
            ) : (
              <>
                <p className="mt-2 text-[15px] leading-snug text-ink-soft">
                  {googleCheckFailed
                    ? "Could not check your linked accounts. You can still link a Google account."
                    : "Link the Google account with this account's email so you can sign in with Google."}
                </p>
                <Button
                  variant="pixel-outline"
                  size="lg"
                  className="mt-3 h-11 px-4 md:h-10"
                  disabled={linkingGoogle}
                  onClick={() => {
                    void linkGoogle();
                  }}
                >
                  {linkingGoogle ? "Opening Google…" : "Link a Google account"}
                </Button>
              </>
            )}
            {googleLinkError ? (
              <p role="alert" className={`${FIELD_ERROR} mt-2`}>
                {googleLinkError}
              </p>
            ) : null}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t-2 border-border pt-4">
            <div className="min-w-0">
              <h3 className="font-display text-2xl leading-none md:text-3xl">Sign out of every device</h3>
              <p className="mt-1 text-[15px] leading-snug text-ink-soft">
                Every session of this account is forgotten, on this device too.
              </p>
            </div>
            <Button
              variant="pixel-outline"
              size="lg"
              className="h-11 px-4 text-destructive hover:border-destructive hover:bg-destructive/10 md:h-10"
              disabled={signingOutEverywhere}
              onClick={signOutEverywhere}
            >
              {signingOutEverywhere ? "Signing out…" : "Sign out everywhere"}
            </Button>
          </div>
          {signOutError ? (
            <p role="alert" className={FIELD_ERROR}>
              {signOutError}
            </p>
          ) : null}
        </section>
      </main>

      <SiteFooter>
        <p>MTGPod · Your account&rsquo;s settings.</p>
      </SiteFooter>
    </div>
  );
}

/** A labeled group of choices with a sentence under each, in the manner of the pod's privacy rows. */
function Choices<T extends string>({
  name,
  legend,
  note,
  choices,
  value,
  onChoose,
}: {
  name: string;
  legend: string;
  note?: string;
  choices: readonly { value: T; label: string; note: string }[];
  value: T;
  onChoose: (value: T) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="w-full p-0">
        <span className={LABEL}>{legend}</span>
      </legend>
      {note ? <p className="text-[15px] leading-snug text-ink-soft">{note}</p> : null}
      <div className="space-y-2">
        {choices.map((choice) => (
          <label key={choice.value} className={CHOICE}>
            <input
              type="radio"
              name={name}
              value={choice.value}
              className="pixel-check mt-0.5"
              checked={value === choice.value}
              onChange={() => onChoose(choice.value)}
            />
            <span className="min-w-0 text-base leading-snug">
              <span className="font-bold uppercase tracking-wide">{choice.label}</span>
              <span className="mt-0.5 block text-[15px] text-ink-soft">{choice.note}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function PasswordField({
  id,
  label,
  type,
  autoComplete,
  value,
  error,
  hint,
  onChange,
}: {
  id: string;
  label: string;
  type: "password";
  autoComplete: "current-password" | "new-password";
  value: string;
  error?: string;
  hint?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="min-w-0 space-y-2">
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        maxLength={LIMITS.passwordMax}
        autoComplete={autoComplete}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`${FIELD} ${error ? "border-destructive" : ""}`}
      />
      {error ? (
        <p id={`${id}-error`} className={FIELD_ERROR}>
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[13px] leading-snug text-ink-faint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function sameSettings(first: AccountSettings, second: AccountSettings): boolean {
  return (
    first.profileVisibility === second.profileVisibility &&
    first.showPods === second.showPods &&
    first.statsVisibility === second.statsVisibility
  );
}
