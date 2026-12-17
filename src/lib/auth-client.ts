import { createAuthClient } from "better-auth/react";
import { usernameClient } from "better-auth/client/plugins";

// The Vite dev server forwards /api to the API server, so the client is same-origin
// and needs no base URL. The username plugin is the account's IGN: unique
// ignoring case, kept lowercased in the table with the typed casing beside it.
export const authClient = createAuthClient({
  plugins: [usernameClient()],
});

export const { useSession, signIn, signUp, signOut, updateUser } = authClient;

/**
 * Whether an IGN is free, asked of the account table itself. `refused` means
 * the question could not be answered (or the IGN breaks the rules), so the form
 * falls back to its own check.
 */
export async function checkIgn(
  ign: string,
): Promise<"free" | "taken" | "refused"> {
  try {
    const result = await authClient.isUsernameAvailable({ username: ign });
    if (result.error) return "refused";
    return result.data?.available ? "free" : "taken";
  } catch {
    return "refused";
  }
}
