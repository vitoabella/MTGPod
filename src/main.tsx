import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./index.css";
import App from "./App";
import { adoptClaimTokenFromLocation } from "@/lib/claim-token";
import { adoptPodKeyFromLocation } from "@/lib/owner-key";

// A personal link points at the player's page. Keep its token for this tab and
// start on the claim page, with the fragment gone from the address bar.
const claim = adoptClaimTokenFromLocation();
if (claim?.redirectTo) window.history.replaceState(null, "", claim.redirectTo);

// An owner link or an invite link keeps its key in storage and loses the
// fragment before React reads the address, so the key never sits in the
// history or the address bar.
adoptPodKeyFromLocation();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
