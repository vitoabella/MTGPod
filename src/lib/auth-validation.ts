/**
 * The sign-in and sign-up rules that do not belong to Better Auth's own form:
 * what a person sees before the request, the safe place to go afterwards, and
 * how the auth server's error codes become words beside the right field.
 */
import { LIMITS } from "@shared/api";

export type AuthField = "name" | "email" | "password";
export type AuthErrors = Partial<Record<AuthField | "form", string>>;

export const DEFAULT_NEXT = "/me";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** The account display name has no shared limit; this is the web app's own. */
export const DISPLAY_NAME_MAX = 60;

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

export function validateDisplayName(value: string): string | undefined {
  const name = value.trim();
  if (!name) return "Enter the name you want to show on your pods.";
  if (name.length > DISPLAY_NAME_MAX) return `Keep the name to ${DISPLAY_NAME_MAX} characters.`;
  return undefined;
}

/**
 * Where to go after signing in. Only same-site app paths are allowed, and the
 * auth pages themselves fall back to My profile so a redirect cannot loop.
 */
export function safeNextPath(value: string | null | undefined): string {
  if (!value) return DEFAULT_NEXT;
  const withoutHash = value.split("#")[0] ?? "";
  if (!withoutHash.startsWith("/") || withoutHash.startsWith("//")) return DEFAULT_NEXT;
  if (/[\u0000-\u001F\u007F\\]/.test(withoutHash)) return DEFAULT_NEXT;
  if (withoutHash.split("/").includes("..")) return DEFAULT_NEXT;

  const path = withoutHash.split("?")[0] ?? "";
  if (path === "/api" || path.startsWith("/api/")) return DEFAULT_NEXT;
  if (path === "/signin" || path === "/signup") return DEFAULT_NEXT;
  return withoutHash;
}

export function authHref(kind: "signin" | "signup", next?: string | null): string {
  const path = safeNextPath(next);
  return path === DEFAULT_NEXT ? `/${kind}` : `/${kind}?next=${encodeURIComponent(path)}`;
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
  FAILED_TO_CREATE_SESSION: { message: "Could not start a session. Try again." },
};

/** Better Auth's error, turned into plain words beside a field when it names one. */
export function mapAuthError(error: AuthErrorLike | null | undefined): AuthProblem {
  if (!error) return { message: "That did not work. Try again." };

  const known = error.code ? ERROR_MESSAGES[error.code] : undefined;
  if (known) return known;

  if (error.status === 409) return ERROR_MESSAGES.USER_ALREADY_EXISTS!;
  if (error.status === 401) return ERROR_MESSAGES.INVALID_EMAIL_OR_PASSWORD!;

  return { message: error.message?.trim() || "That did not work. Try again." };
}

export function errorsForProblem(problem: AuthProblem): AuthErrors {
  return problem.field ? { [problem.field]: problem.message } : { form: problem.message };
}
