import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from "react-router";

import { adoptClaimTokenFromLocation } from "@/lib/claim-token";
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
 * The trophy gallery is a developer tool. The `DEV` check and the dynamic
 * import keep both the route and the page's code out of a production build.
 * Nothing on the site links to it; the developer types the address.
 */
const DevTrophyGalleryPage = import.meta.env.DEV
  ? lazy(() => import("@/pages/dev-trophy-gallery"))
  : null;

/** The pixel sheet is a developer tool too: the palette and every sprite at the size it ships at. */
const DevPixelSheetPage = import.meta.env.DEV ? lazy(() => import("@/pages/dev-pixel-sheet")) : null;

/** The board gallery is a developer tool as well: the tiered board and its climbs with sample pods. */
const DevBoardGalleryPage = import.meta.env.DEV ? lazy(() => import("@/pages/dev-board-gallery")) : null;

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
        {DevTrophyGalleryPage && (
          <Route
            path="/dev/trophies"
            element={
              <Suspense fallback={null}>
                <DevTrophyGalleryPage />
              </Suspense>
            }
          />
        )}
        {DevPixelSheetPage && (
          <Route
            path="/dev/pixels"
            element={
              <Suspense fallback={null}>
                <DevPixelSheetPage />
              </Suspense>
            }
          />
        )}
        {DevBoardGalleryPage && (
          <Route
            path="/dev/board"
            element={
              <Suspense fallback={null}>
                <DevBoardGalleryPage />
              </Suspense>
            }
          />
        )}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
