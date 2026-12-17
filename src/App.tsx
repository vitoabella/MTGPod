import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from "react-router";

import { adoptClaimTokenFromLocation } from "@/lib/claim-token";
import { RequireIgn } from "@/components/ign-gate";
import { ClaimPage } from "@/pages/claim-page";
import { CreatePodPage } from "@/pages/create-pod";
import { DemoPage } from "@/pages/demo-page";
import { DemoPlayerPage } from "@/pages/demo-player-page";
import { DemoStatsPage } from "@/pages/demo-stats-page";
import { HomePage } from "@/pages/home";
import { LeaderboardPage } from "@/pages/leaderboard-page";
import { NotFoundPage } from "@/pages/not-found";
import { PlayerPage } from "@/pages/player-page";
import { PodPage } from "@/pages/pod-page";
import { PodSettingsPage } from "@/pages/pod-settings";
import { PodStatsPage } from "@/pages/pod-stats-page";
import { ProfilePage } from "@/pages/profile-page";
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
        <Route
          path="/me"
          element={
            <RequireIgn>
              <ProfilePage />
            </RequireIgn>
          }
        />
        <Route path="/p/:slug/settings" element={<PodSettingsPage />} />
        <Route path="/p/:slug/stats" element={<PodStatsPage />} />
        <Route
          path="/p/:slug/players/:playerId/claim"
          element={
            <RequireIgn>
              <ClaimPage />
            </RequireIgn>
          }
        />
        <Route path="/p/:slug/players/:playerId" element={<PlayerPage />} />
        <Route path="/p/:slug" element={<PodPage />} />
        <Route path="/demo" element={<DemoPage />} />
        <Route path="/demo/stats" element={<DemoStatsPage />} />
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
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
