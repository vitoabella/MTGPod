/**
 * The short form an account made before account IDs existed is asked to fill in
 * the next time it signs in: a display name and a hashtag name, with the same
 * checks as sign-up. It comes before anything else in the account, and signing
 * out stays one press away.
 */
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import { AccountIdFields } from "@/components/account-id-fields";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { LoadingPanel } from "@/components/status-panels";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import {
  authHref,
  safeNextPath,
  validateDisplayName,
  type AuthErrors,
} from "@/lib/auth-validation";
import { useDocumentTitle } from "@/lib/use-document-title";
import { hashtagForStorage, typedHashtagProblem } from "@shared/account-name";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";

export function WelcomePage() {
  const { data: session, isPending } = useSession();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNextPath(searchParams.get("next"));

  const [checking, setChecking] = useState(true);
  const [name, setName] = useState("");
  const [hashtag, setHashtag] = useState("");
  const [errors, setErrors] = useState<AuthErrors>({});
  const [busy, setBusy] = useState(false);

  useDocumentTitle("Choose your account ID · MTGPod");

  // The display name starts at the one the account already has, so the form
  // only asks for what is missing. An account that already has an ID has
  // nothing left to do here.
  useEffect(() => {
    if (isPending) return;
    if (!session?.user) {
      setChecking(false);
      return;
    }

    let cancelled = false;
    setChecking(true);
    void api
      .getMyIdentity()
      .then((answer) => {
        if (cancelled) return;
        if (answer.identity) {
          navigate(next, { replace: true });
          return;
        }
        setName((current) => current || session.user.name);
        setChecking(false);
      })
      .catch(() => {
        if (!cancelled) setChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isPending, session?.user, next, navigate]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const found: AuthErrors = {
      name: validateDisplayName(name),
      hashtag: typedHashtagProblem(hashtag),
    };
    if (Object.values(found).some(Boolean)) {
      setErrors(found);
      return;
    }

    setErrors({});
    setBusy(true);
    try {
      await api.updateMyIdentity(name.trim(), hashtagForStorage(hashtag));
      navigate(next, { replace: true });
    } catch (error) {
      if (isApiRequestError(error)) {
        setErrors({
          name: error.fields.displayName,
          hashtag: error.fields.hashtag,
          form: Object.keys(error.fields).length === 0 ? messageForError(error) : undefined,
        });
      } else {
        setErrors({ form: messageForError(error) });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader />

      <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Your account ID" }]} className="mb-4" />

        {isPending || checking ? (
          <LoadingPanel label="Reading your account" note="Checking whether you have chosen an account ID." />
        ) : !session?.user ? (
          <div className="border-2 border-foreground p-5">
            <h1 className="font-display text-3xl leading-none md:text-4xl">Sign in to choose an account ID</h1>
            <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">
              An account ID belongs to an account. Reading a pod, its standings and its statistics needs no
              account.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" asChild>
                <Link to={authHref("signin")}>Sign in</Link>
              </Button>
              <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" asChild>
                <Link to={authHref("signup")}>Create an account</Link>
              </Button>
            </div>
          </div>
        ) : (
          <>
            <p className={LABEL}>One more step</p>
            <h1 className="mt-1 font-display text-4xl leading-none md:text-5xl">Choose your account ID</h1>
            <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">
              Your display name and hashtag name together are your account ID, the handle that tells you apart
              from a namesake. A pod&rsquo;s owner can link your seat at the table to your account by it. This is
              asked once.
            </p>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="mt-7 space-y-5 border-2 border-foreground p-4 md:p-6"
            >
              <AccountIdFields
                idPrefix="welcome"
                displayName={name}
                hashtag={hashtag}
                displayNameError={errors.name}
                hashtagError={errors.hashtag}
                checkAvailability
                autoFocus
                onDisplayNameChange={(value) => {
                  setName(value);
                  setErrors((current) => ({ ...current, name: undefined, form: undefined }));
                }}
                onHashtagChange={(value) => {
                  setHashtag(value);
                  setErrors((current) => ({ ...current, hashtag: undefined, form: undefined }));
                }}
              />

              {errors.form ? (
                <p role="alert" className={FIELD_ERROR}>
                  {errors.form}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-border pt-4">
                <Button type="submit" variant="pixel" size="lg" className="h-11 px-4 md:h-10" disabled={busy}>
                  {busy ? "Saving…" : "Save and continue"}
                </Button>
                <p className="text-[15px] text-ink-soft">
                  Signed in as <span className="text-foreground">{session.user.email}</span>
                </p>
              </div>
            </form>
          </>
        )}
      </main>

      <SiteFooter>
        <p>MTGPod · An account ID belongs to one account and is unique ignoring case.</p>
      </SiteFooter>
    </div>
  );
}
