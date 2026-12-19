/**
 * The administrators of the site, as the Admin page lists them: who they are,
 * the way to appoint another by the email it signed up with, and the way to
 * remove one. An administrator never removes themselves, and the server
 * refuses it too, so the page always keeps the administrator using it.
 */
import { useState, type FormEvent } from "react";

import { SectionHeading } from "@/components/section-heading";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { playSaveChime } from "@/lib/sound";
import { LIMITS, type AdminResponse, type Administrator } from "@shared/api";
import { accountIdForDisplay } from "@shared/account-name";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";

/** An email as the form checks it before it is sent; the API checks it again. */
function emailProblem(email: string): string | null {
  if (email.trim().length === 0) return "Enter the email the account signed up with.";
  if (email.length > LIMITS.email) return `Use at most ${LIMITS.email} characters.`;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "That does not look like an email address.";
  return null;
}

export function AdministratorsSection({
  admin,
  onReload,
}: {
  admin: AdminResponse;
  /** Asks the page to read the administration again, after a change was saved. */
  onReload: () => void;
}) {
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<{ email?: string; form?: string }>({});
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState("");

  async function addAdministrator(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (adding) return;

    const problem = emailProblem(email);
    if (problem) {
      setErrors({ email: problem });
      return;
    }

    setAdding(true);
    setErrors({});
    try {
      await api.addAdministrator({ email: email.trim() });
      playSaveChime();
      setEmail("");
      onReload();
    } catch (error) {
      if (isApiRequestError(error) && error.fields.email) {
        setErrors({ email: error.fields.email });
      } else {
        setErrors({ form: messageForError(error) });
      }
    } finally {
      setAdding(false);
    }
  }

  async function removeAdministrator(administrator: Administrator) {
    if (removing !== null) return;

    setRemoving(administrator.userId);
    setRemoveError("");
    try {
      await api.removeAdministrator(administrator.userId);
      onReload();
    } catch (error) {
      setRemoveError(messageForError(error));
    } finally {
      setRemoving(null);
    }
  }

  return (
    <section aria-labelledby="admin-administrators-heading" className="mt-10 border-t-2 border-border pt-8">
      <SectionHeading id="admin-administrators-heading">Administrators</SectionHeading>
      <p className="mt-4 max-w-prose text-[15px] leading-relaxed text-ink-soft">
        An administrator may open this page and change what the whole site shares. The first administrator is
        appointed from the command line with <code className="text-foreground">bun run admin:grant</code>; the
        others are appointed here.
      </p>

      <ul className="mt-5 divide-y-2 divide-border border-2 border-border">
        {admin.administrators.map((administrator) => {
          const isMe = administrator.userId === admin.me;
          return (
            <li key={administrator.userId} className="flex flex-wrap items-center justify-between gap-3 p-3">
              <div className="min-w-0">
                <p className="break-words text-base font-bold text-foreground">
                  {administrator.name.trim() || "Unnamed account"}
                  {isMe ? <span className="ml-2 font-normal text-ink-soft">(you)</span> : null}
                </p>
                <p className="break-all text-[15px] text-ink-soft">{administrator.email}</p>
                <p className="text-[13px] text-ink-faint">
                  {administrator.accountId ? `${accountIdForDisplay(administrator.accountId)} · ` : ""}
                  since {new Date(administrator.since).toLocaleDateString()}
                </p>
              </div>
              {isMe ? null : (
                <Button
                  variant="pixel-outline"
                  size="lg"
                  className="h-11 px-4 text-destructive hover:border-destructive hover:bg-destructive/10 md:h-10"
                  disabled={removing !== null}
                  onClick={() => void removeAdministrator(administrator)}
                >
                  {removing === administrator.userId ? "Removing…" : "Remove"}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {removeError ? (
        <p role="alert" className={`${FIELD_ERROR} mt-3`}>
          {removeError}
        </p>
      ) : null}

      <form onSubmit={addAdministrator} noValidate className="mt-6 border-2 border-border p-3">
        <h3 className="font-display text-2xl leading-none md:text-3xl">Add an administrator</h3>
        <p className="mt-2 text-[15px] leading-snug text-ink-soft">
          Use the email the account signed up with. The account has to exist first.
        </p>
        <div className="mt-4 flex flex-wrap items-start gap-3">
          <div className="min-w-[12rem] flex-1">
            <label htmlFor="admin-email" className={LABEL}>
              Email
            </label>
            <input
              id="admin-email"
              type="email"
              value={email}
              maxLength={LIMITS.email}
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "admin-email-error" : undefined}
              className={`${FIELD} ${errors.email ? "border-destructive" : ""}`}
            />
          </div>
          <Button
            type="submit"
            variant="pixel"
            size="lg"
            className="mt-[1.9rem] h-11 px-4 md:h-10"
            disabled={adding}
          >
            {adding ? "Adding…" : "Add"}
          </Button>
        </div>
        {errors.email ? (
          <p id="admin-email-error" className={`${FIELD_ERROR} mt-2`}>
            {errors.email}
          </p>
        ) : null}
        {errors.form ? (
          <p role="alert" className={`${FIELD_ERROR} mt-2`}>
            {errors.form}
          </p>
        ) : null}
      </form>
    </section>
  );
}
