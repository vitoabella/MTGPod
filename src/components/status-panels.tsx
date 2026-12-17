import type { ReactNode } from "react";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";
import { VisitorOnly } from "@/components/visitor-only";
import { useDocumentTitle } from "@/lib/use-document-title";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";

export function LoadingPanel({ label = "Loading the pod", note }: { label?: string; note?: string }) {
  return (
    <div role="status" className="border-2 border-border p-5">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="inline-block size-3.5 bg-amber motion-safe:animate-blink" />
        <p className={LABEL}>{label}</p>
      </div>
      <p className="mt-2 text-[15px] text-ink-soft">{note ?? "Reading the season off the cabinet. One moment."}</p>
    </div>
  );
}

export function ErrorPanel({
  title = "That did not load",
  message,
  onRetry,
  retrying = false,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  return (
    <div role="alert" className="border-2 border-destructive/70 p-5">
      <h2 className="font-display text-2xl leading-none md:text-3xl">{title}</h2>
      <p className="mt-2 text-base text-ink-soft">{message}</p>
      {onRetry && (
        <Button variant="pixel-outline" size="lg" className="mt-4 h-11 px-4 md:h-10" onClick={onRetry} disabled={retrying}>
          {retrying ? "Trying again…" : "Try again"}
        </Button>
      )}
    </div>
  );
}

/** A whole screen for an address that leads nowhere. */
export function MissingScreen({
  title = "No pod at this address",
  account = true,
  children,
}: {
  title?: string;
  /** False on the demo, which must not call the API for a session. */
  account?: boolean;
  children: ReactNode;
}) {
  useDocumentTitle(`${title} · MTGPod`);

  const demo = (
    <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" asChild>
      <Link to="/demo">See the demo pod</Link>
    </Button>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader account={account} />
      <main id="content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 md:px-6 md:py-16">
        <h1 className="font-display text-4xl leading-none md:text-6xl">{title}</h1>
        <div className="mt-4 max-w-prose space-y-3 text-base text-ink-soft">{children}</div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" asChild>
            <Link to="/">Back to home</Link>
          </Button>
          {/* The demo is a visitor's way in; the demo's own screens, which ask no session, always offer it. */}
          {account ? <VisitorOnly>{demo}</VisitorOnly> : demo}
        </div>
      </main>
    </div>
  );
}
