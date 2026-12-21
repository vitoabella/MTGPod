/**
 * The sign-in and sign-up rules that do not belong to Better Auth's own form:
 * what a person sees before the request, the safe place to go afterwards, and
 * how the auth server's error codes become words beside the right field.
 */
import { LIMITS } from "@shared/api";
import { DISPLAY_NAME_MAX, displayNameProblem } from "@shared/account-name";

export type AuthField = "name" | "hashtag" | "email" | "password" | "confirm";
export type AuthErrors = Partial<Record<AuthField | "form", string>>;

/**
 * Where an account goes when it has nowhere in particular to return to: home,
 * which is the Pods board for an account that is signed in.
 */
export const DEFAULT_NEXT = "/";

/** The page that asks an account without an account ID to choose one. */
export const WELCOME_PATH = "/welcome";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export { DISPLAY_NAME_MAX };

export function validateEmail(value: string): string | undefined {
  const email = value.trim();
  if (!email) return "Enter your email address.";
  if (email.length > LIMITS.email) return `Keep the email to ${LIMITS.email} characters.`;
  if (!EMAIL_PATTERN.test(email)) return "Enter a valid email address, like name@example.com.";
  return undefined;
}

export function validatePassword(value: string): string | undefined {
  if (!value) return "Enter a password.";
  if (value.length < LIMITS.passwordMin) return `Use at least ${LIMITS.passwordMin} characters.`;
  if (value.length > LIMITS.passwordMax) return `Use at most ${LIMITS.passwordMax} characters.`;
  return undefined;
}

/** The second typing of a new password. It never leaves the form: it only has to match. */
export function validatePasswordConfirmation(password: string, confirmation: string): string | undefined {
  if (!confirmation) return "Enter the password again.";
  if (confirmation !== password) return "The two passwords do not match.";
  return undefined;
}

/** The display name rules live in shared/account-name.ts, so the API gives the same answer. */
export function validateDisplayName(value: string): string | undefined {
  return displayNameProblem(value);
}

/**
 * Where to go after signing in. Only same-site app paths are allowed, and the
 * auth pages themselves fall back to home so a redirect cannot loop.
 */
export function safeNextPath(value: string | null | undefined): string {
  if (!value) return DEFAULT_NEXT;
  const withoutHash = value.split("#")[0] ?? "";
  if (!withoutHash.startsWith("/") || withoutHash.startsWith("//")) return DEFAULT_NEXT;
  if (/[\u0000-\u001F\u007F\\]/.test(withoutHash)) return DEFAULT_NEXT;
  if (withoutHash.split("/").includes("..")) return DEFAULT_NEXT;

  const path = withoutHash.split("?")[0] ?? "";
  if (path === "/api" || path.startsWith("/api/")) return DEFAULT_NEXT;
  if (path === "/signin" || path === "/signup" || path === WELCOME_PATH) return DEFAULT_NEXT;
  return withoutHash;
}

export function authHref(kind: "signin" | "signup", next?: string | null): string {
  const path = safeNextPath(next);
  return path === DEFAULT_NEXT ? `/${kind}` : `/${kind}?next=${encodeURIComponent(path)}`;
}

/** The form that asks an account without an ID for its two names, returning to `next` after. */
export function welcomeHref(next?: string | null): string {
  const path = safeNextPath(next);
  return path === DEFAULT_NEXT ? WELCOME_PATH : `${WELCOME_PATH}?next=${encodeURIComponent(path)}`;
}

/** A same-site path made absolute on this page's address, or on `origin` when a caller gives one. */
function absoluteSiteUrl(path: string, origin?: string): string {
  const base = origin ?? (typeof window === "undefined" ? "" : window.location.origin);
  return base ? new URL(path, base).toString() : path;
}

/**
 * Where Google sign-in comes back to: the sign-in page, with the safe `next`
 * path kept, which sends a signed-in visitor on to that page (or to choose
 * their names). The address is made absolute on the web app's own origin, so
 * in development the browser returns to the web app rather than the API port.
 */
export function googleSignInReturnUrl(next?: string | null, origin?: string): string {
  return absoluteSiteUrl(authHref("signin", next), origin);
}

/** Where linking a Google account comes back to: the account's settings page. */
export function googleLinkReturnUrl(origin?: string): string {
  return absoluteSiteUrl("/me/settings", origin);
}

export type AuthErrorLike = {
  code?: string;
  message?: string;
  status?: number;
};

export type AuthProblem = {
  field?: AuthField;
  message: string;
};

const ERROR_MESSAGES: Record<string, AuthProblem> = {
  USER_ALREADY_EXISTS: {
    field: "email",
    message: "An account with that email already exists. Sign in instead.",
  },
  INVALID_EMAIL: { field: "email", message: "Enter a valid email address." },
  INVALID_EMAIL_OR_PASSWORD: { message: "That email and password do not match." },
  EMAIL_NOT_VERIFIED: {
    field: "email",
    message: "Confirm your email address before signing in.",
  },
  EMAIL_PASSWORD_DISABLED: { message: "Email and password sign-in is turned off." },
  PASSWORD_TOO_SHORT: {
    field: "password",
    message: `Use at least ${LIMITS.passwordMin} characters.`,
  },
  PASSWORD_TOO_LONG: {
    field: "password",
    message: `Use at most ${LIMITS.passwordMax} characters.`,
  },
  INVALID_NAME: { field: "name", message: "Enter a name to show on your pods." },
  NAME_TOO_LONG: {
    field: "name",
    message: `Keep the name to ${DISPLAY_NAME_MAX} characters.`,
  },
  ACCOUNT_ID_TAKEN: {
    field: "hashtag",
    message: "That account ID is taken. Try another hashtag name.",
  },
  ACCOUNT_NAME_INVALID: { message: "That account name is not allowed." },
  FAILED_TO_CREATE_SESSION: { message: "Could not start a session. Try again." },
  PROVIDER_NOT_FOUND: { message: "Google sign-in is not connected on this site." },
};

/** Better Auth's error, turned into plain words beside a field when it names one. */
export function mapAuthError(error: AuthErrorLike | null | undefined): AuthProblem {
  if (!error) return { message: "That did not work. Try again." };

  const known = error.code ? ERROR_MESSAGES[error.code] : undefined;
  if (known) return known;

  // The sign-up name check refuses in the same words wherever its code is lost.
  if (/account ID is taken/i.test(error.message ?? "")) {
    return { field: "hashtag", message: "That account ID is taken. Try another hashtag name." };
  }

  if (error.status === 409) return ERROR_MESSAGES.USER_ALREADY_EXISTS!;
  if (error.status === 401) return ERROR_MESSAGES.INVALID_EMAIL_OR_PASSWORD!;

  return { message: error.message?.trim() || "That did not work. Try again." };
}

export function errorsForProblem(problem: AuthProblem): AuthErrors {
  return problem.field ? { [problem.field]: problem.message } : { form: problem.message };
}

const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  account_not_linked:
    "An account with that email already exists. Sign in with your email and password, then link Google in Settings.",
  google_name_unavailable: "Google sign-in could not make a free account ID. Try again.",
  account_already_linked_to_different_user: "That Google account is already linked to another account.",
  unable_to_link_account: "Google could not be linked to this account. Try again.",
  unable_to_create_user: "Google sign-in could not make an account. Try again.",
  unable_to_create_session: "Could not start a session. Try again.",
  unable_to_get_user_info: "Google did not send back your account details. Try again.",
  invalid_code: "That Google sign-in has expired. Try again.",
  state_mismatch: "Google sign-in could not be checked. Try again.",
  state_invalid: "Google sign-in could not be checked. Try again.",
  state_not_found: "Google sign-in could not be checked. Try again.",
  invalid_callback_request: "Google sign-in could not be completed. Try again.",
  signup_disabled: "Creating an account with Google is turned off on this site.",
};

/**
 * The `error` an OAuth callback put in the address, turned into plain words.
 * `action` chooses the words for a cancelled Google sign-in and for a refusal
 * that names no reason.
 */
export function googleAuthErrorMessage(
  error: string | null | undefined,
  action: "sign in" | "link" = "sign in",
): string | undefined {
  if (!error) return undefined;
  const code = error.trim().toLowerCase();
  if (!code) return undefined;
  if (code === "access_denied" || code === "user_cancelled" || code === "cancelled" || code === "no_code") {
    return action === "link"
      ? "Linking a Google account was cancelled."
      : "Google sign-in was cancelled. You can try again or sign in with email.";
  }
  if (code === "email_does_not_match") {
    return "That Google account uses a different email address from this account.";
  }
  const known = GOOGLE_ERROR_MESSAGES[code];
  if (known) return known;
  return action === "link"
    ? "Google account linking did not finish. Try again."
    : "Google sign-in did not finish. Try again.";
}

/**
 * The sign-in service's refusal of a new password, in plain words. One code
 * means two things there: at a change of password, INVALID_PASSWORD says the
 * current password is not right.
 */
export function passwordChangeMessage(error: AuthErrorLike | null | undefined): string {
  if (!error) return mapAuthError(error).message;
  switch (error.code) {
    case "PASSWORD_TOO_SHORT":
      return `Use at least ${LIMITS.passwordMin} characters.`;
    case "PASSWORD_TOO_LONG":
      return `Use at most ${LIMITS.passwordMax} characters.`;
    case "INVALID_PASSWORD":
      return "The current password is not right.";
    case "CREDENTIAL_ACCOUNT_NOT_FOUND":
      return "This account has no password to change: it signs in another way.";
    default:
      return mapAuthError(error).message;
  }
}
