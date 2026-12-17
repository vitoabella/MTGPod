import { createAuthClient } from "better-auth/react";

// The Vite dev server forwards /api to the API server, so the client is
// same-origin and needs no base URL. An account's display name is the name the
// sign-in service keeps; its hashtag name travels with the sign-up request in
// a header and is kept on the app's own table.
export const authClient = createAuthClient();

export const { useSession, signIn, signUp, signOut } = authClient;
