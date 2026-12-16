import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./index.css";
import App from "./App";
import { adoptOwnerKeyFromLocation } from "@/lib/owner-key";

// An owner link keeps its key in storage and loses the fragment before React
// reads the address, so the key never sits in the history or the address bar.
adoptOwnerKeyFromLocation();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
