/**
 * An account made before IGNS existed is asked for one before anything else in
 * the account. The pages that need it sit behind this guard, so the question is
 * asked once and never again; everything public is left alone.
 */
import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";

import { LoadingPanel } from "@/components/status-panels";
import { useSession } from "@/lib/auth-client";
import { welcomeHref } from "@/lib/auth-validation";

export function RequireIgn({ children }: { children: ReactNode }) {
  const { data: session, isPending } = useSession();
  const location = useLocation();

  // Nothing of the account is shown until the session is known, so its pages
  // cannot flash their content before the question is asked.
  if (isPending) {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6">
          <LoadingPanel label="Reading your account" note="Checking that your account has its IGN." />
        </main>
      </div>
    );
  }

  if (session?.user && !session.user.username) {
    return <Navigate to={welcomeHref(`${location.pathname}${location.search}`)} replace />;
  }

  return <>{children}</>;
}
