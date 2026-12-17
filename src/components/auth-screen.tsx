/**
 * Sign in and sign up share one screen: three fields at most, the same rules
 * before sending, and the same safe return to wherever the visitor came from.
 */
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { IgnField } from "@/components/ign-field";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { signIn, signUp, useSession } from "@/lib/auth-client";
import {
  DISPLAY_NAME_MAX,
  afterAuthHref,
  authHref,
  errorsForProblem,
  mapAuthError,
  safeNextPath,
  validateDisplayName,
  validateEmail,
  validatePassword,
  type AuthErrorLike,
  type AuthErrors,
} from "@/lib/auth-validation";
import { useDocumentTitle } from "@/lib/use-document-title";
import { cn } from "@/lib/utils";
import { LIMITS } from "@shared/api";
import { ignProblem } from "@shared/ign";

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

  const next = safeNextPath(searchParams.get("next"));
  const nextParam = searchParams.get("next");

  const [name, setName] = useState("");
  const [ign, setIgn] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<AuthErrors>({});
  const [busy, setBusy] = useState(false);

  useDocumentTitle(`${signingIn ? "Sign in" : "Create an account"} · MTGPod`);

  // Already signed in: the page has nothing left to ask. An account that still
  // has to choose an IGN is sent there before anything else.
  useEffect(() => {
    if (session?.user) navigate(afterAuthHref(session.user, next), { replace: true });
  }, [session?.user, next, navigate]);

  const otherMode = signingIn ? "signup" : "signin";
  const otherHref = nextParam
    ? `/${otherMode}?next=${encodeURIComponent(next)}`
    : authHref(otherMode, next);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const found: AuthErrors = {
      email: validateEmail(email),
      password: validatePassword(password),
      name: signingIn ? undefined : validateDisplayName(name),
      ign: signingIn ? undefined : ignProblem(ign),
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
            username: ign.trim(),
          });

      if (result.error) {
        setErrors(errorsForProblem(mapAuthError(result.error as AuthErrorLike)));
        return;
      }
      navigate(afterAuthHref(result.data?.user, next), { replace: true });
    } catch (error) {
      setErrors(errorsForProblem(mapAuthError(error as AuthErrorLike)));
    } finally {
      setBusy(false);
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
            ? "An account keeps your IGN, your claimed names and the pods you belong to. Pods themselves need no account to be read."
            : "An account keeps your IGN, your claimed names and the pods you belong to. You can claim a roster name later with the personal link its owner gives you."}
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5 border-2 border-foreground p-4 md:p-6">
          {signingIn ? null : (
            <>
              <div className="space-y-2">
                <label htmlFor="auth-name" className={LABEL}>
                  Display name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  value={name}
                  maxLength={DISPLAY_NAME_MAX}
                  autoComplete="name"
                  onChange={(event) => {
                    setName(event.target.value);
                    setErrors((current) => ({ ...current, name: undefined, form: undefined }));
                  }}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? "auth-name-error" : "auth-name-hint"}
                  className={cn(FIELD, errors.name && "border-destructive")}
                />
                <FieldError id="auth-name-error" message={errors.name} />
                <p id="auth-name-hint" className="text-[13px] leading-snug text-ink-faint">
                  Shown on the pods you join. A roster name is claimed separately.
                </p>
              </div>

              <IgnField
                id="auth-ign"
                value={ign}
                error={errors.ign}
                onChange={(value) => {
                  setIgn(value);
                  setErrors((current) => ({ ...current, ign: undefined, form: undefined }));
                }}
              />
            </>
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
      </main>

      <SiteFooter>
        <p>MTGPod · Accounts keep claimed names and pod memberships. Reading a pod needs no account.</p>
      </SiteFooter>
    </div>
  );
}
