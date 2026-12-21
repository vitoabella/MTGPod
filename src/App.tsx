import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { BrowserRouter, Route, Routes, useLocation, useNavigate, useParams } from "react-router";

import { adoptClaimTokenFromLocation } from "@/lib/claim-token";
import { RequireSiteAdmin } from "@/components/admin-gate";
import { RequireIdentity } from "@/components/identity-gate";
import { AccountSettingsPage } from "@/pages/account-settings-page";
import { AdminPage } from "@/pages/admin-page";
import { ClaimPage } from "@/pages/claim-page";
import { ComingSoonPage } from "@/pages/coming-soon";
import { CreatePodPage } from "@/pages/create-pod";
import { DemoPage } from "@/pages/demo-page";
import { DemoPlayerPage } from "@/pages/demo-player-page";
import { DemoProfilePage } from "@/pages/demo-profile-page";
import { DemoStatsPage } from "@/pages/demo-stats-page";
import { HomePage } from "@/pages/home";
import { LeaderboardPage } from "@/pages/leaderboard-page";
import { MyStatsPage } from "@/pages/my-stats-page";
import { NotFoundPage } from "@/pages/not-found";
import { PlayerPage } from "@/pages/player-page";
import { PodPage } from "@/pages/pod-page";
import { PodSettingsPage } from "@/pages/pod-settings";
import { PodStatsPage } from "@/pages/pod-stats-page";
import { ProfilePreviewPage } from "@/pages/profile-preview-page";
import { ProfilePage } from "@/pages/profile-page";
import { PublicProfilePage } from "@/pages/public-profile-page";
import { SignInPage } from "@/pages/sign-in";
import { SignUpPage } from "@/pages/sign-up";
import { WelcomePage } from "@/pages/welcome";
import { podNameForStorage, podNameProblem } from "@shared/pod-name";
import { podPath } from "@/lib/pod-view";
import { MINI_GAMES_PATH, REPORT_SUGGEST_PATH } from "@/lib/site-nav";

/**
 * The three galleries are developer tools: every trophy and its award, every
 * piece of pixel art, and the tiered board with its climbs. The dynamic import
 * keeps each page's code out of the main bundle and loads it only when its
 * address is opened. While the app runs in development mode they are open to
 * the developer, as before; on the live site they are open to a site
 * administrator, who reaches them from the Admin page, and to nobody else.
 */
const TrophyGalleryPage = lazy(() => import("@/pages/dev-trophy-gallery"));
const PixelSheetPage = lazy(() => import("@/pages/dev-pixel-sheet"));
const BoardGalleryPage = lazy(() => import("@/pages/dev-board-gallery"));
const ProfileGalleryPage = lazy(() => import("@/pages/dev-profile-gallery"));

/** One gallery behind the administrator's guard, loaded only when it is opened. */
function Gallery({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <RequireSiteAdmin title={title}>{children}</RequireSiteAdmin>
    </Suspense>
  );
}

/** A tab that changes pod addresses starts at the top; in-page anchors stay put. */
function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) return;
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  return null;
}

/**
 * A personal link pasted while the app is already open changes only the hash.
 * Keep its token in this tab and move on to the claim page.
 */
function ClaimLinkAdoption() {
  const { hash } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!hash.startsWith("#claim=")) return;
    const adopted = adoptClaimTokenFromLocation();
    if (adopted?.redirectTo) navigate(adopted.redirectTo, { replace: true });
  }, [hash, navigate]);

  return null;
}

/**
 * A pod's page, opened at `/<pod name>`. The first segment of the address
 * must be a pod's name; another address, or a malformed one, is not a pod
 * page, so the visitor gets the site's own "nothing lives here" screen
 * instead of a pod page that could never load. A name typed with spaces is
 * sent on, once, to the address where the pod lives, with its underscores.
 */
function PodRoute({ children }: { children: ReactNode }) {
  const params = useParams<{ podName: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const typed = params.podName ?? "";
  const kept = podNameForStorage(typed);
  const valid = kept !== null && podNameProblem(kept) === undefined;

  useEffect(() => {
    if (!valid || kept === null || kept === typed) return;
    const rest = location.pathname.split("/").slice(2).join("/").replace(/\/$/, "");
    navigate(`${podPath(kept)}${rest ? `/${rest}` : ""}${location.search}${location.hash}`, { replace: true });
  }, [valid, kept, typed, location.pathname, location.search, location.hash, navigate]);

  if (!valid) return <NotFoundPage />;
  // While the address is being corrected, nothing of the pod is drawn under the wrong name.
  if (kept !== typed) return null;
  return children;
}

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <ClaimLinkAdoption />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/create" element={<CreatePodPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        {/* Two screens the top bar names for an account before they are built. Each says what will stand there, and that it is not open yet. */}
        <Route path={MINI_GAMES_PATH} element={<ComingSoonPage />} />
        <Route path={REPORT_SUGGEST_PATH} element={<ComingSoonPage />} />
        <Route path="/signin" element={<SignInPage />} />
        <Route path="/signup" element={<SignUpPage />} />
        <Route path="/welcome" element={<WelcomePage />} />
        <Route path="/u/:displayName/:hashtag" element={<PublicProfilePage />} />
        <Route
          path="/me"
          element={
            <RequireIdentity>
              <ProfilePage />
            </RequireIdentity>
          }
        />
        {/* The preview of a Google sign-in, for a visitor who is not signed in: it sits beside the guard, not behind it. */}
        <Route path="/me/preview" element={<ProfilePreviewPage />} />
        <Route
          path="/me/settings"
          element={
            <RequireIdentity>
              <AccountSettingsPage />
            </RequireIdentity>
          }
        />
        {/* The signed-in account's extended statistics, where View stats on My profile leads. */}
        <Route
          path="/me/stats"
          element={
            <RequireIdentity>
              <MyStatsPage />
            </RequireIdentity>
          }
        />
        {/* The site's administration. The API decides who is an administrator, and the page shows nothing to anyone else. */}
        <Route path="/admin" element={<AdminPage />} />
        {/* A pod lives at its name: /<pod name>, with the # of the name written as %23 in the address. */}
        <Route path="/:podName/settings" element={<PodRoute><PodSettingsPage /></PodRoute>} />
        <Route path="/:podName/stats" element={<PodRoute><PodStatsPage /></PodRoute>} />
        <Route
          path="/:podName/players/:playerId/claim"
          element={
            <PodRoute>
              <RequireIdentity>
                <ClaimPage />
              </RequireIdentity>
            </PodRoute>
          }
        />
        <Route path="/:podName/players/:playerId" element={<PodRoute><PlayerPage /></PodRoute>} />
        <Route path="/:podName" element={<PodRoute><PodPage /></PodRoute>} />
        <Route path="/demo" element={<DemoPage />} />
        <Route path="/demo/stats" element={<DemoStatsPage />} />
        <Route path="/demo/u/:displayName/:hashtag" element={<DemoProfilePage />} />
        <Route path="/demo/players/:playerId" element={<DemoPlayerPage />} />
        <Route
          path="/dev/trophies"
          element={
            <Gallery title="Trophy gallery">
              <TrophyGalleryPage />
            </Gallery>
          }
        />
        <Route
          path="/dev/pixels"
          element={
            <Gallery title="Pixel sheet">
              <PixelSheetPage />
            </Gallery>
          }
        />
        <Route
          path="/dev/board"
          element={
            <Gallery title="Board gallery">
              <BoardGalleryPage />
            </Gallery>
          }
        />
        <Route
          path="/dev/profile"
          element={
            <Gallery title="My profile">
              <ProfileGalleryPage />
            </Gallery>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
