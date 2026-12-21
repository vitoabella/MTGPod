/**
 * Sign in and sign up share one screen: a few fields at most, the same rules
 * before sending, and the same safe return to wherever the visitor came from.
 * Signing up also chooses the display name and hashtag name that make the
 * account's ID, and types its password twice.
 *
 * Signing in also offers Google: when the site has Google's credentials the
 * choice starts Google's real sign-in and returns to the safe `next` page;
 * while those credentials are absent it keeps the preview of Google (see
 * src/lib/google-preview.ts).
 */
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import { AccountIdFields } from "@/components/account-id-fields";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { GoogleSignInDialog } from "@/components/google-sign-in-dialog";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import googleLogo from "@/assets/icons/google.png";
import { api } from "@/lib/api";
import { signIn, signUp, useSession } from "@/lib/auth-client";
import {
  errorsForProblem,
  googleAuthErrorMessage,
  googleSignInReturnUrl,
  mapAuthError,
  safeNextPath,
  validateDisplayName,
  validateEmail,
  validatePassword,
  validatePasswordConfirmation,
  welcomeHref,
  type AuthErrorLike,
  type AuthErrors,
} from "@/lib/auth-validation";
import { createGooglePreview, PROFILE_PREVIEW_PATH, saveGooglePreview } from "@/lib/google-preview";
import { loadSite, useSite } from "@/lib/site";
import { useDocumentTitle } from "@/lib/use-document-title";
import { cn } from "@/lib/utils";
import { ACCOUNT_HASHTAG_HEADER, LIMITS } from "@shared/api";
import { hashtagForStorage, typedHashtagProblem } from "@shared/account-name";

type AuthMode = "signin" | "signup";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className={FIELD_ERROR}>
      {message}
    </p>
  );
}

export function AuthScreen({ mode }: { mode: AuthMode }) {
  const signingIn = mode === "signin";
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { data: session } = useSession();
  const { site } = useSite();

  const next = safeNextPath(searchParams.get("next"));
  const nextParam = searchParams.get("next");
  const googleError = googleAuthErrorMessage(searchParams.get("error"));

  const [name, setName] = useState("");
  const [hashtag, setHashtag] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  /** Typed only when signing up, and never sent: it has to match the password. */
  const [confirmation, setConfirmation] = useState("");
  const [errors, setErrors] = useState<AuthErrors>({});
  const [busy, setBusy] = useState(false);
  /** The stand-in for Google's window, and whether it is making the account. */
  const [googleOpen, setGoogleOpen] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  useDocumentTitle(`${signingIn ? "Sign in" : "Create an account"} · MTGPod`);

  /** Where the account belongs: its next page, or the form that asks for its names first. */
  async function landingFor(destination: string): Promise<string> {
    try {
      const answer = await api.getMyIdentity();
      return answer.identity ? destination : welcomeHref(destination);
    } catch {
      return destination;
    }
  }

  // Already signed in: the page has nothing left to ask. An account that still
  // has to choose its names is sent there before anything else.
  useEffect(() => {
    if (!session?.user) return;
    let cancelled = false;
    void landingFor(next).then((destination) => {
      if (!cancelled) navigate(destination, { replace: true });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user, next, navigate]);

  // A Google sign-in that came back with an error in the address says so in
  // the form's usual message box.
  useEffect(() => {
    if (!googleError) return;
    setErrors((current) => ({ ...current, form: googleError }));
  }, [googleError]);

  const otherMode = signingIn ? "signup" : "signin";
  const otherHref = nextParam
    ? `/${otherMode}?next=${encodeURIComponent(next)}`
    : `${otherMode === "signin" ? "/signin" : "/signup"}`;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const found: AuthErrors = {
      email: validateEmail(email),
      password: validatePassword(password),
      confirm: signingIn ? undefined : validatePasswordConfirmation(password, confirmation),
      name: signingIn ? undefined : validateDisplayName(name),
      hashtag: signingIn ? undefined : typedHashtagProblem(hashtag),
    };
    if (Object.values(found).some(Boolean)) {
      setErrors(found);
      return;
    }

    setErrors({});
    setBusy(true);
    try {
      const result = signingIn
        ? await signIn.email({ email: email.trim(), password })
        : await signUp.email({
            email: email.trim(),
            password,
            name: name.trim(),
            // The app's own table files the hashtag name with the new account,
            // kept without the spaces the visitor typed.
            fetchOptions: {
              headers: { [ACCOUNT_HASHTAG_HEADER]: hashtagForStorage(hashtag) },
            },
          });

      if (result.error) {
        setErrors(errorsForProblem(mapAuthError(result.error as AuthErrorLike)));
        return;
      }
      navigate(await landingFor(next), { replace: true });
    } catch (error) {
      setErrors(errorsForProblem(mapAuthError(error as AuthErrorLike)));
    } finally {
      setBusy(false);
    }
  }

  /**
   * The Google choice: the real sign-in when the site has Google's
   * credentials, and otherwise the preview dialog. The site is read first so a
   * visitor who clicks before it has arrived still gets the right one.
   */
  async function chooseGoogle() {
    if (googleBusy) return;
    const shared = await loadSite();
    if (shared.googleSignIn) {
      await startGoogleSignIn();
      return;
    }
    setGoogleOpen(true);
  }

  /**
   * Starts Google's real sign-in. The callback returns to the sign-in page
   * with the safe `next` path kept, where the signed-in visitor is sent on to
   * their page or to choose their names; an error comes back to the same page.
   */
  async function startGoogleSignIn() {
    if (googleBusy) return;
    setGoogleBusy(true);
    setErrors({});
    try {
      const returnUrl = googleSignInReturnUrl(next);
      const result = await signIn.social({
        provider: "google",
        callbackURL: returnUrl,
        errorCallbackURL: returnUrl,
      });
      if (result.error) {
        setErrors(errorsForProblem(mapAuthError(result.error as AuthErrorLike)));
        setGoogleBusy(false);
      }
    } catch {
      setErrors({ form: "Google sign-in could not start. Check your connection, then try again." });
      setGoogleBusy(false);
    }
  }

  /**
   * The preview of a Google sign-in: the name makes an account, kept for this
   * tab only, and My profile is shown as that account would see it. The
   * number after the first name is drawn again while an account has the ID.
   */
  async function continueWithGoogle(fullName: string) {
    if (googleBusy) return;
    setGoogleBusy(true);
    try {
      const account = await createGooglePreview(fullName, {
        isFree: async (displayName, hashtag) =>
          (await api.checkAccountId(displayName, hashtag)).available,
      });
      saveGooglePreview(account);
      navigate(PROFILE_PREVIEW_PATH, { replace: true });
    } catch {
      setErrors({ form: "The preview could not be made. Try again." });
      setGoogleOpen(false);
    } finally {
      setGoogleBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader action={<Link to="/" className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft hover:text-foreground">Front door</Link>} />

      <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <Breadcrumbs
          items={[{ label: "Home", to: "/" }, { label: signingIn ? "Sign in" : "Create an account" }]}
          className="mb-4"
        />
        <h1 className="font-display text-4xl leading-none md:text-5xl">
          {signingIn ? "Sign in" : "Create an account"}
        </h1>
        <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">
          {signingIn
            ? "An account keeps your ID, your claimed names and the pods you belong to. Pods themselves need no account to be read."
            : "An account keeps your ID, your claimed names and the pods you belong to. You can claim a roster name later with the personal link its owner gives you."}
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5 border-2 border-foreground p-4 md:p-6">
          {signingIn ? (
            <>
              <Button
                type="button"
                variant="pixel-outline"
                size="lg"
                className="h-11 w-full px-4 md:h-10"
                disabled={googleBusy}
                onClick={() => {
                  void chooseGoogle();
                }}
              >
                <img src={googleLogo} alt="" width={20} height={20} className="size-5" />
                Continue with Google
              </Button>
              <div aria-hidden="true" className="flex items-center gap-3">
                <span className="h-0.5 flex-1 bg-border" />
                <span className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-faint">or</span>
                <span className="h-0.5 flex-1 bg-border" />
              </div>
            </>
          ) : null}
          {signingIn ? null : (
            <AccountIdFields
              idPrefix="auth"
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
          )}

          <div className="space-y-2">
            <label htmlFor="auth-email" className={LABEL}>
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              value={email}
              maxLength={LIMITS.email}
              autoComplete="email"
              spellCheck={false}
              onChange={(event) => {
                setEmail(event.target.value);
                setErrors((current) => ({ ...current, email: undefined, form: undefined }));
              }}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "auth-email-error" : undefined}
              className={cn(FIELD, errors.email && "border-destructive")}
            />
            <FieldError id="auth-email-error" message={errors.email} />
          </div>

          <div className="space-y-2">
            <label htmlFor="auth-password" className={LABEL}>
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              value={password}
              minLength={LIMITS.passwordMin}
              maxLength={LIMITS.passwordMax}
              autoComplete={signingIn ? "current-password" : "new-password"}
              onChange={(event) => {
                setPassword(event.target.value);
                setErrors((current) => ({ ...current, password: undefined, form: undefined }));
              }}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? "auth-password-error" : "auth-password-hint"}
              className={cn(FIELD, errors.password && "border-destructive")}
            />
            <FieldError id="auth-password-error" message={errors.password} />
            <p id="auth-password-hint" className="text-[13px] leading-snug text-ink-faint">
              {signingIn
                ? "The password you chose when you made the account."
                : `At least ${LIMITS.passwordMin} characters.`}
            </p>
          </div>

          {signingIn ? null : (
            <div className="space-y-2">
              <label htmlFor="auth-confirm" className={LABEL}>
                Confirm password
              </label>
              <input
                id="auth-confirm"
                type="password"
                value={confirmation}
                maxLength={LIMITS.passwordMax}
                autoComplete="new-password"
                onChange={(event) => {
                  setConfirmation(event.target.value);
                  setErrors((current) => ({ ...current, confirm: undefined }));
                }}
                aria-invalid={Boolean(errors.confirm)}
                aria-describedby={errors.confirm ? "auth-confirm-error" : undefined}
                className={cn(FIELD, errors.confirm && "border-destructive")}
              />
              <FieldError id="auth-confirm-error" message={errors.confirm} />
            </div>
          )}

          {errors.form ? (
            <p role="alert" className={FIELD_ERROR}>
              {errors.form}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-border pt-4">
            <Button type="submit" variant="pixel" size="lg" className="h-11 px-4 md:h-10" disabled={busy}>
              {busy ? (signingIn ? "Signing in…" : "Creating…") : signingIn ? "Sign in" : "Create account"}
            </Button>
            <p className="text-[15px] text-ink-soft">
              {signingIn ? "No account yet? " : "Already have one? "}
              <Link
                to={otherHref}
                className="font-bold uppercase tracking-[0.06em] underline underline-offset-4 hover:text-foreground"
              >
                {signingIn ? "Create one" : "Sign in"}
              </Link>
            </p>
          </div>
        </form>

        {/* Outside the form: a form may not sit inside another one. */}
        {signingIn && !site.googleSignIn ? (
          <GoogleSignInDialog
            open={googleOpen}
            busy={googleBusy}
            onCancel={() => setGoogleOpen(false)}
            onContinue={continueWithGoogle}
          />
        ) : null}
      </main>

      <SiteFooter>
        <p>MTGPod · Accounts keep claimed names and pod memberships. Reading a pod needs no account.</p>
      </SiteFooter>
    </div>
  );
}
