/**
 * Settings: the account's privacy settings, starting with who may see the
 * extended stats on its public profile. The page sits behind the identity
 * guard, like My profile, and is dressed in the default gold.
 */
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { SectionHeading } from "@/components/section-heading";
import { ErrorPanel, LoadingPanel } from "@/components/status-panels";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { authHref } from "@/lib/auth-validation";
import { useSession } from "@/lib/auth-client";
import { accentStyle } from "@/lib/pod-skin";
import { playSaveChime } from "@/lib/sound";
import { useDocumentTitle } from "@/lib/use-document-title";
import type { StatsVisibility } from "@shared/api";

type SettingsStatus = "loading" | "ready" | "signedOut" | "error";

/** The accent every account page wears: the look the design starts with. */
const SETTINGS_ACCENT = "gold";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";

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

export function AccountSettingsPage() {
  const { data: session, isPending } = useSession();
  const [status, setStatus] = useState<SettingsStatus>("loading");
  const [statsVisibility, setStatsVisibility] = useState<StatsVisibility | null>(null);
  const [savedVisibility, setSavedVisibility] = useState<StatsVisibility | null>(null);
  const [pageError, setPageError] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [reload, setReload] = useState(0);

  useDocumentTitle("Settings · MTGPod");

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
        setStatsVisibility(answer.settings.statsVisibility);
        setSavedVisibility(answer.settings.statsVisibility);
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

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || statsVisibility === null) return;

    setSaving(true);
    setFormError("");
    try {
      const settings = await api.updateMyStatsVisibility(statsVisibility);
      setStatsVisibility(settings.statsVisibility);
      setSavedVisibility(settings.statsVisibility);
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

  if (status !== "ready" || statsVisibility === null || savedVisibility === null) {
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
            <LoadingPanel label="Loading your settings" note="Reading who may see your extended stats." />
          )}
        </main>
      </div>
    );
  }

  const changed = statsVisibility !== savedVisibility;

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground" style={accentStyle(SETTINGS_ACCENT)}>
      <SiteHeader />

      <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Settings" }]} className="mb-4" />
        <h1 className="font-display text-4xl leading-none md:text-5xl">Settings</h1>

        <section aria-labelledby="settings-privacy-heading" className="mt-8">
          <SectionHeading id="settings-privacy-heading">Privacy</SectionHeading>

          <form onSubmit={save} noValidate className="mt-4 space-y-5">
            <fieldset className="space-y-2">
              <legend className={LABEL}>Who can see your extended stats?</legend>
              <p className="text-[15px] leading-snug text-ink-soft">
                Your extended stats are your record in each pod and your win rate. The figures on your player card
                are always shown.
              </p>
              <div className="space-y-2">
                {STATS_VISIBILITY_CHOICES.map((choice) => (
                  <label
                    key={choice.value}
                    className="flex min-h-11 cursor-pointer items-start gap-3 border-2 border-border p-3 has-[:checked]:border-gold has-[:checked]:bg-gold/10"
                  >
                    <input
                      type="radio"
                      name="settings-stats-visibility"
                      value={choice.value}
                      className="pixel-check mt-0.5"
                      checked={statsVisibility === choice.value}
                      onChange={() => {
                        setStatsVisibility(choice.value);
                        setSaved(false);
                        setFormError("");
                      }}
                    />
                    <span className="min-w-0 text-base leading-snug">
                      <span className="font-bold uppercase tracking-wide">{choice.label}</span>
                      <span className="mt-0.5 block text-[15px] text-ink-soft">{choice.note}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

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
      </main>

      <SiteFooter>
        <p>MTGPod · Your account&rsquo;s settings.</p>
      </SiteFooter>
    </div>
  );
}
