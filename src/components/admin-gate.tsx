import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";

import { ErrorPanel, LoadingPanel } from "@/components/status-panels";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { authHref } from "@/lib/auth-validation";

type Status = "loading" | "ready" | "signedOut" | "denied" | "error";

/**
 * The developer's galleries on the live site: open to a site administrator
 * and to nobody else. Who is an administrator is decided by the API, as on
 * the Admin page. While the app runs in development mode the galleries stay
 * open to the developer, as they always were, and nothing is asked of the API.
 *
 * The galleries hold sample data only, so this guard is a courtesy rather
 * than a lock: it keeps visitors out of pages meant for the developer.
 */
export function RequireSiteAdmin({ children, title }: { children: ReactNode; title: string }) {
  const developing = import.meta.env.DEV;
  const [status, setStatus] = useState<Status>(developing ? "ready" : "loading");
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (developing) return;

    const controller = new AbortController();
    setStatus("loading");
    setError("");

    void api
      .getAdmin(controller.signal)
      .then(() => {
        if (!controller.signal.aborted) setStatus("ready");
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        if (isApiRequestError(caught)) {
          if (caught.code === "sign_in_required") {
            setStatus("signedOut");
            return;
          }
          if (caught.code === "not_allowed") {
            setStatus("denied");
            return;
          }
        }
        setError(messageForError(caught));
        setStatus("error");
      });

    return () => controller.abort();
  }, [developing, reload]);

  if (status === "ready") return <>{children}</>;

  const frame = "flex min-h-dvh flex-col bg-background text-foreground";
  const panel = (heading: string, text: string, action: ReactNode) => (
    <div className={frame}>
      <SiteHeader />
      <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <h1 className="font-display text-4xl leading-none md:text-5xl">{title}</h1>
        <div className="mt-5 border-2 border-foreground p-5">
          <h2 className="font-display text-2xl leading-none md:text-3xl">{heading}</h2>
          <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">{text}</p>
          <div className="mt-4 flex flex-wrap gap-3">{action}</div>
        </div>
      </main>
    </div>
  );

  if (status === "loading") {
    return (
      <div className={frame}>
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6">
          <LoadingPanel label={`Opening ${title.toLowerCase()}`} note="Checking that this account is an administrator." />
        </main>
      </div>
    );
  }

  if (status === "signedOut") {
    return panel(
      "Sign in to open this gallery",
      "The galleries are for the developer of the app and for the site\u2019s administrators. Reading a pod, its standings and its statistics needs no account.",
      <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" asChild>
        <Link to={authHref("signin", window.location.pathname)}>Sign in</Link>
      </Button>,
    );
  }

  if (status === "error") {
    return (
      <div className={frame}>
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6">
          <ErrorPanel title="This gallery did not open" message={error} onRetry={() => setReload((current) => current + 1)} />
        </main>
      </div>
    );
  }

  return panel(
    "This gallery is for the site\u2019s administrators",
    "This account is not an administrator, so there is nothing here for it. An administrator can reach every gallery from the Admin page.",
    <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" asChild>
      <Link to="/">Back to home</Link>
    </Button>,
  );
}
