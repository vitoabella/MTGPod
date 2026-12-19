import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from "react-router";

import { adoptClaimTokenFromLocation } from "@/lib/claim-token";
import { RequireSiteAdmin } from "@/components/admin-gate";
import { RequireIdentity } from "@/components/identity-gate";
import { AccountSettingsPage } from "@/pages/account-settings-page";
import { AdminPage } from "@/pages/admin-page";
import { ClaimPage } from "@/pages/claim-page";
import { CreatePodPage } from "@/pages/create-pod";
import { DemoPage } from "@/pages/demo-page";
import { DemoPlayerPage } from "@/pages/demo-player-page";
import { DemoProfilePage } from "@/pages/demo-profile-page";
import { DemoStatsPage } from "@/pages/demo-stats-page";
import { HomePage } from "@/pages/home";
import { LeaderboardPage } from "@/pages/leaderboard-page";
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

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <ClaimLinkAdoption />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/create" element={<CreatePodPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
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
        {/* The site's administration. The API decides who is an administrator, and the page shows nothing to anyone else. */}
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/p/:slug/settings" element={<PodSettingsPage />} />
        <Route path="/p/:slug/stats" element={<PodStatsPage />} />
        <Route
          path="/p/:slug/players/:playerId/claim"
          element={
            <RequireIdentity>
              <ClaimPage />
            </RequireIdentity>
          }
        />
        <Route path="/p/:slug/players/:playerId" element={<PlayerPage />} />
        <Route path="/p/:slug" element={<PodPage />} />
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
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
