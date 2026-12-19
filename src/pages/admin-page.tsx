/**
 * The Admin page: the site's administration, which stands apart from any one
 * pod and is open to a site administrator only.
 *
 * Who may open it is decided by the API: an account that is not an
 * administrator is refused there, and this page then says so and shows
 * nothing of the administration. A visitor who is not signed in is offered
 * the way in.
 */
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";

import { AdministratorsSection } from "@/components/admin/administrators-section";
import { AnnouncementSection } from "@/components/admin/announcement-section";
import { ChoicesSection } from "@/components/admin/choices-section";
import { FontsSection } from "@/components/admin/fonts-section";
import { IconsSection } from "@/components/admin/icons-section";
import { SeasonsSection } from "@/components/admin/seasons-section";
import { ViewingSection } from "@/components/admin/viewing-section";
import { OverviewSection } from "@/components/admin/overview-section";
import { PodsSection } from "@/components/admin/pods-section";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { SectionPill } from "@/components/section-pill";
import { ErrorPanel, LoadingPanel } from "@/components/status-panels";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import { authHref } from "@/lib/auth-validation";
import { accentStyle } from "@/lib/pod-skin";
import { ADMIN_PAGE_SECTIONS } from "@/lib/section-pill";
import { useDocumentTitle } from "@/lib/use-document-title";
import type { AdminResponse } from "@shared/api";

type Status = "loading" | "ready" | "signedOut" | "notAdmin" | "error";

/** The accent the administration wears: the look the design starts with, as the account's own pages do. */
const ADMIN_ACCENT = "gold";

export function AdminPage() {
  const { data: session, isPending } = useSession();
  const [status, setStatus] = useState<Status>("loading");
  const [admin, setAdmin] = useState<AdminResponse | null>(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useDocumentTitle("Admin · MTGPod");

  useEffect(() => {
    if (isPending) return;

    const controller = new AbortController();
    setStatus("loading");
    setError("");

    void api
      .getAdmin(controller.signal)
      .then((answer) => {
        if (controller.signal.aborted) return;
        setAdmin(answer);
        setStatus("ready");
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        if (isApiRequestError(caught)) {
          if (caught.code === "sign_in_required") {
            setStatus("signedOut");
            return;
          }
          if (caught.code === "not_allowed") {
            setStatus("notAdmin");
            return;
          }
        }
        setError(messageForError(caught));
        setStatus("error");
      });

    return () => controller.abort();
  }, [isPending, session?.user, reload]);

  const readAgain = useCallback(() => setReload((current) => current + 1), []);

  const frame = "flex min-h-dvh flex-col bg-background text-foreground";

  if (isPending || status === "loading") {
    return (
      <div className={frame}>
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 md:px-6">
          <LoadingPanel label="Opening the administration" note="Checking that this account is an administrator." />
        </main>
      </div>
    );
  }

  if (status === "signedOut") {
    return (
      <div className={frame}>
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
          <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Admin" }]} className="mb-4" />
          <h1 className="font-display text-4xl leading-none md:text-5xl">Admin</h1>
          <div className="mt-5 border-2 border-foreground p-5">
            <h2 className="font-display text-2xl leading-none md:text-3xl">Sign in to open the administration</h2>
            <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">
              The administration belongs to the site&rsquo;s administrators. Reading a pod, its standings and its
              statistics needs no account.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" asChild>
                <Link to={authHref("signin", "/admin")}>Sign in</Link>
              </Button>
            </div>
          </div>
        </main>
        <SiteFooter>
          <p>MTGPod · The administration belongs to the site&rsquo;s administrators.</p>
        </SiteFooter>
      </div>
    );
  }

  if (status === "notAdmin") {
    return (
      <div className={frame}>
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
          <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Admin" }]} className="mb-4" />
          <h1 className="font-display text-4xl leading-none md:text-5xl">Admin</h1>
          <div className="mt-5 border-2 border-foreground p-5">
            <h2 className="font-display text-2xl leading-none md:text-3xl">This page is for the site&rsquo;s administrators</h2>
            <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">
              This account is not an administrator, so there is nothing here for it to change. An administrator can
              add the account on this page.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" asChild>
                <Link to="/">Back to home</Link>
              </Button>
            </div>
          </div>
        </main>
        <SiteFooter>
          <p>MTGPod · The administration belongs to the site&rsquo;s administrators.</p>
        </SiteFooter>
      </div>
    );
  }

  if (status === "error" || admin === null) {
    return (
      <div className={frame}>
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6">
          <ErrorPanel title="The administration did not load" message={error} onRetry={readAgain} />
        </main>
      </div>
    );
  }

  return (
    <div className={frame} style={accentStyle(ADMIN_ACCENT)}>
      <SiteHeader />
      <SectionPill sections={ADMIN_PAGE_SECTIONS} accent={ADMIN_ACCENT} />

      <main id="content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Admin" }]} className="mb-4" />
        <h1 className="font-display text-4xl leading-none md:text-5xl">Admin</h1>
        <p className="mt-3 max-w-prose text-[15px] leading-relaxed text-ink-soft">
          What the whole site shares, which no one pod owns. Every change here takes effect at once, for everyone.
        </p>

        <OverviewSection statistics={admin.statistics} health={admin.health} />

        <PodsSection />

        <AnnouncementSection />

        <ChoicesSection />

        <FontsSection />

        <IconsSection />

        <SeasonsSection />

        <ViewingSection />

        <AdministratorsSection admin={admin} onReload={readAgain} />
      </main>

      <SiteFooter>
        <p>MTGPod · The administration belongs to the site&rsquo;s administrators.</p>
      </SiteFooter>
    </div>
  );
}
