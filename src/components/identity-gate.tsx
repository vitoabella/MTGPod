/**
 * An account made before account IDs existed is asked for its two names before
 * anything else in the account. The pages that need it sit behind this guard,
 * so the question is asked once and never again; everything public is left
 * alone.
 */
import { useEffect, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router";

import { ErrorPanel, LoadingPanel } from "@/components/status-panels";
import { api, messageForError } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import { welcomeHref } from "@/lib/auth-validation";

type GateStatus = "loading" | "ready" | "error";

export function RequireIdentity({ children }: { children: ReactNode }) {
  const { data: session, isPending } = useSession();
  const location = useLocation();
  const [status, setStatus] = useState<GateStatus>("loading");
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [takenCareOf, setTakenCareOf] = useState(false);

  useEffect(() => {
    if (isPending) return;
    if (!session?.user) {
      setStatus("ready");
      return;
    }

    const controller = new AbortController();
    setStatus("loading");
    setError("");

    void api
      .getMyIdentity(controller.signal)
      .then((answer) => {
        if (controller.signal.aborted) return;
        setTakenCareOf(answer.identity !== null);
        setStatus("ready");
      })
      .catch((caught) => {
        if (controller.signal.aborted) return;
        setError(messageForError(caught));
        setStatus("error");
      });

    return () => controller.abort();
  }, [session?.user, isPending, reload]);

  // Nothing of the account is shown until the session is known, so its pages
  // cannot flash their content before the question is asked.
  if (isPending || status === "loading") {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6">
          <LoadingPanel label="Reading your account" note="Checking that your account has chosen its ID." />
        </main>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6">
          <ErrorPanel
            title="Your account did not load"
            message={error}
            onRetry={() => setReload((current) => current + 1)}
          />
        </main>
      </div>
    );
  }

  if (session?.user && !takenCareOf) {
    return <Navigate to={welcomeHref(`${location.pathname}${location.search}`)} replace />;
  }

  return <>{children}</>;
}
