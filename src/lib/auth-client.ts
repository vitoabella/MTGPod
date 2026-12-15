import { createAuthClient } from "better-auth/react";

// The Vite dev server forwards /api to the API server, so the client is same-origin
// and needs no base URL.
export const authClient = createAuthClient();

export const { useSession, signIn, signUp, signOut } = authClient;
