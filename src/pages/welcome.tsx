/**
 * The short form an account made before IGNS existed is asked to fill in the
 * next time it signs in: a display name and an IGN, with the same checks as
 * sign-up. It comes before anything else in the account, and signing out stays
 * one press away.
 */
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { IgnField } from "@/components/ign-field";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { LoadingPanel } from "@/components/status-panels";
import { Button } from "@/components/ui/button";
import { updateUser, useSession } from "@/lib/auth-client";
import {
  DISPLAY_NAME_MAX,
  authHref,
  errorsForProblem,
  mapAuthError,
  safeNextPath,
  validateDisplayName,
  type AuthErrorLike,
  type AuthErrors,
} from "@/lib/auth-validation";
import { useDocumentTitle } from "@/lib/use-document-title";
import { cn } from "@/lib/utils";
import { ignProblem } from "@shared/ign";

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

export function WelcomePage() {
  const { data: session, isPending, refetch } = useSession();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNextPath(searchParams.get("next"));

  const [name, setName] = useState("");
  const [ign, setIgn] = useState("");
  const [errors, setErrors] = useState<AuthErrors>({});
  const [busy, setBusy] = useState(false);

  useDocumentTitle("Choose your IGN · MTGPod");

  // The display name starts at the one the account already has, so the form
  // only asks for what is missing.
  useEffect(() => {
    if (session?.user) setName((current) => current || session.user.name);
  }, [session?.user]);

  // An account that already has an IGN has nothing left to do here.
  useEffect(() => {
    if (session?.user?.username) navigate(next, { replace: true });
  }, [session?.user?.username, next, navigate]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const found: AuthErrors = {
      name: validateDisplayName(name),
      ign: ignProblem(ign),
    };
    if (Object.values(found).some(Boolean)) {
      setErrors(found);
      return;
    }

    setErrors({});
    setBusy(true);
    try {
      // Both forms of the handle go together: the table keeps the lowercase one
      // for its unique index, and this one for showing the handle as it was typed.
      const result = await updateUser({
        name: name.trim(),
        username: ign.trim(),
        displayUsername: ign.trim(),
      });
      if (result.error) {
        setErrors(errorsForProblem(mapAuthError(result.error as AuthErrorLike)));
        return;
      }
      await refetch();
      navigate(next, { replace: true });
    } catch (error) {
      setErrors(errorsForProblem(mapAuthError(error as AuthErrorLike)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader />

      <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Your IGN" }]} className="mb-4" />

        {isPending ? (
          <LoadingPanel label="Reading your account" note="Checking whether you have chosen an IGN." />
        ) : !session?.user ? (
          <div className="border-2 border-foreground p-5">
            <h1 className="font-display text-3xl leading-none md:text-4xl">Sign in to choose an IGN</h1>
            <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">
              An IGN belongs to an account. Reading a pod, its standings and its statistics needs no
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
            <h1 className="mt-1 font-display text-4xl leading-none md:text-5xl">Choose your IGN</h1>
            <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">
              Your IGN is short for in-game name. It is the handle that tells you apart from a
              namesake, and a pod&rsquo;s owner can link your seat at the table to your account by it.
              This is asked once.
            </p>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="mt-7 space-y-5 border-2 border-foreground p-4 md:p-6"
            >
              <div className="space-y-2">
                <label htmlFor="welcome-name" className={LABEL}>
                  Display name
                </label>
                <input
                  id="welcome-name"
                  type="text"
                  value={name}
                  maxLength={DISPLAY_NAME_MAX}
                  autoComplete="name"
                  onChange={(event) => {
                    setName(event.target.value);
                    setErrors((current) => ({ ...current, name: undefined, form: undefined }));
                  }}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? "welcome-name-error" : "welcome-name-hint"}
                  className={cn(FIELD, errors.name && "border-destructive")}
                />
                <FieldError id="welcome-name-error" message={errors.name} />
                <p id="welcome-name-hint" className="text-[13px] leading-snug text-ink-faint">
                  The name your account shows on the pods you join.
                </p>
              </div>

              <IgnField
                id="welcome-ign"
                value={ign}
                error={errors.ign}
                onChange={(value) => {
                  setIgn(value);
                  setErrors((current) => ({ ...current, ign: undefined, form: undefined }));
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
        <p>MTGPod · An IGN belongs to one account and is unique ignoring case.</p>
      </SiteFooter>
    </div>
  );
}
