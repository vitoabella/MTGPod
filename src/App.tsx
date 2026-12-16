import { useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router";

import { CreatePodPage } from "@/pages/create-pod";
import { DemoPage } from "@/pages/demo-page";
import { HomePage } from "@/pages/home";
import { NotFoundPage } from "@/pages/not-found";
import { PodPage } from "@/pages/pod-page";
import { PodSettingsPage } from "@/pages/pod-settings";

/** A tab that changes pod addresses starts at the top; in-page anchors stay put. */
function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) return;
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  return null;
}

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/create" element={<CreatePodPage />} />
        <Route path="/p/:slug/settings" element={<PodSettingsPage />} />
        <Route path="/p/:slug" element={<PodPage />} />
        <Route path="/demo" element={<DemoPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
