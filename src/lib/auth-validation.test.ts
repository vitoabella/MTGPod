import { describe, expect, it } from "vitest";

import {
  DEFAULT_NEXT,
  DISPLAY_NAME_MAX,
  WELCOME_PATH,
  authHref,
  errorsForProblem,
  googleAuthErrorMessage,
  googleLinkReturnUrl,
  googleSignInReturnUrl,
  mapAuthError,
  passwordChangeMessage,
  safeNextPath,
  validateDisplayName,
  validateEmail,
  validatePassword,
  validatePasswordConfirmation,
  welcomeHref,
} from "./auth-validation";
import { LIMITS } from "@shared/api";

describe("form checks", () => {
  it("asks for a valid email within the shared limit", () => {
    expect(validateEmail("")).toMatch(/Enter your email/);
    expect(validateEmail("not-an-email")).toMatch(/valid email/);
    expect(validateEmail(`${"a".repeat(LIMITS.email)}@x.com`)).toMatch(/characters/);
    expect(validateEmail("priya@example.com")).toBeUndefined();
  });

  it("keeps the password inside its shared limits", () => {
    expect(validatePassword("")).toMatch(/Enter a password/);
    expect(validatePassword("short")).toMatch(/at least 8/);
    expect(validatePassword("x".repeat(LIMITS.passwordMax + 1))).toMatch(/at most/);
    expect(validatePassword("correct horse")).toBeUndefined();
  });

  it("asks for the password a second time, and for the same one", () => {
    expect(validatePasswordConfirmation("correct horse", "")).toMatch(/Enter the password again/);
    expect(validatePasswordConfirmation("correct horse", "correct hors")).toMatch(/do not match/);
    expect(validatePasswordConfirmation("correct horse", "correct horse")).toBeUndefined();
  });

  it("asks for a display name", () => {
    expect(validateDisplayName("  ")).toMatch(/Enter the name/);
    expect(validateDisplayName("x".repeat(DISPLAY_NAME_MAX + 1))).toMatch(/Keep the name/);
    expect(validateDisplayName("Priya")).toBeUndefined();
  });
});

describe("where to go after signing in", () => {
  it("accepts only same-site app paths", () => {
    expect(safeNextPath(null)).toBe(DEFAULT_NEXT);
    expect(safeNextPath(undefined)).toBe(DEFAULT_NEXT);
    expect(safeNextPath("")).toBe(DEFAULT_NEXT);
    expect(safeNextPath("https://evil.example/steal")).toBe(DEFAULT_NEXT);
    expect(safeNextPath("//evil.example/steal")).toBe(DEFAULT_NEXT);
    expect(safeNextPath("/")).toBe("/");
    expect(safeNextPath("/p/abc")).toBe("/p/abc");
    expect(safeNextPath("/p/abc?season=2026-09")).toBe("/p/abc?season=2026-09");
    expect(safeNextPath("/p/abc/players/xyz/claim")).toBe("/p/abc/players/xyz/claim");
  });

  it("drops the fragment so a secret cannot travel in the return path", () => {
    expect(safeNextPath("/p/abc#owner=secret")).toBe("/p/abc");
    expect(safeNextPath("/p/abc/players/xyz#claim=secret")).toBe("/p/abc/players/xyz");
  });

  it("refuses the API, the auth pages themselves, and path tricks", () => {
    expect(safeNextPath("/api/me/pods")).toBe(DEFAULT_NEXT);
    expect(safeNextPath("/signin?next=/p/abc")).toBe(DEFAULT_NEXT);
    expect(safeNextPath("/signup")).toBe(DEFAULT_NEXT);
    expect(safeNextPath("/welcome")).toBe(DEFAULT_NEXT);
    expect(safeNextPath("/p/../settings")).toBe(DEFAULT_NEXT);
    expect(safeNextPath("/p\\abc")).toBe(DEFAULT_NEXT);
    expect(safeNextPath("/p/abc\u0000")).toBe(DEFAULT_NEXT);
  });

  it("builds auth links without repeating the default destination", () => {
    expect(authHref("signin", DEFAULT_NEXT)).toBe("/signin");
    expect(authHref("signup")).toBe("/signup");
    expect(authHref("signin", "/me")).toBe("/signin?next=%2Fme");
    expect(authHref("signin", "/p/abc/players/xyz/claim")).toBe(
      "/signin?next=%2Fp%2Fabc%2Fplayers%2Fxyz%2Fclaim",
    );
  });

  it("builds the link to the form that asks for an account ID", () => {
    expect(WELCOME_PATH).toBe("/welcome");
    expect(welcomeHref()).toBe("/welcome");
    expect(welcomeHref(DEFAULT_NEXT)).toBe("/welcome");
    expect(welcomeHref("/me")).toBe("/welcome?next=%2Fme");
    expect(welcomeHref("/p/abc")).toBe("/welcome?next=%2Fp%2Fabc");
  });
});

describe("Better Auth errors in plain words", () => {
  it("puts a taken email beside the email field", () => {
    const problem = mapAuthError({ code: "USER_ALREADY_EXISTS", status: 422 });
    expect(problem.field).toBe("email");
    expect(problem.message).toMatch(/already exists/);
    expect(errorsForProblem(problem)).toEqual({ email: problem.message });
  });

  it("keeps a wrong password as a whole-form message", () => {
    const problem = mapAuthError({ code: "INVALID_EMAIL_OR_PASSWORD", message: "ignored" });
    expect(problem.field).toBeUndefined();
    expect(problem.message).toMatch(/do not match/);
    expect(errorsForProblem(problem)).toEqual({ form: problem.message });
  });

  it("uses the status when the code is missing", () => {
    expect(mapAuthError({ status: 409 }).field).toBe("email");
    expect(mapAuthError({ status: 401 }).message).toMatch(/do not match/);
  });

  it("falls back to the server's message, then to a calm default", () => {
    expect(mapAuthError({ code: "SOMETHING_NEW", message: "Try a different address." }).message).toBe(
      "Try a different address.",
    );
    expect(mapAuthError({ code: "SOMETHING_NEW", message: "   " }).message).toMatch(/did not work/);
    expect(mapAuthError(null).message).toMatch(/did not work/);
  });

  it("puts a taken account ID beside the hashtag field", () => {
    const taken = mapAuthError({ code: "ACCOUNT_ID_TAKEN" });
    expect(taken.field).toBe("hashtag");
    expect(taken.message).toMatch(/taken/);
    expect(errorsForProblem(taken)).toEqual({ hashtag: taken.message });
  });

  it("says why a new password was refused, and tells a wrong current password from a weak new one", () => {
    expect(passwordChangeMessage({ code: "INVALID_PASSWORD" })).toBe("The current password is not right.");
    expect(passwordChangeMessage({ code: "PASSWORD_TOO_SHORT" })).toMatch(/at least 8/);
    expect(passwordChangeMessage({ code: "PASSWORD_TOO_LONG" })).toMatch(/at most/);
    expect(passwordChangeMessage({ code: "CREDENTIAL_ACCOUNT_NOT_FOUND" })).toMatch(/no password to change/);
    expect(passwordChangeMessage({ code: "SOMETHING_NEW", message: "Try again later." })).toBe("Try again later.");
    expect(passwordChangeMessage(null)).toMatch(/did not work/);
  });
});

describe("Google sign-in's return addresses and errors", () => {
  it("returns to the sign-in page with a safe next path on this site's own address", () => {
    expect(googleSignInReturnUrl("/p/abc", "https://mtgpod.example")).toBe(
      "https://mtgpod.example/signin?next=%2Fp%2Fabc",
    );
    expect(googleSignInReturnUrl(null, "https://mtgpod.example")).toBe("https://mtgpod.example/signin");
    // Outside addresses, the auth pages themselves and the API fall back to home.
    expect(googleSignInReturnUrl("https://evil.example/steal", "https://mtgpod.example")).toBe(
      "https://mtgpod.example/signin",
    );
    expect(googleSignInReturnUrl("/signup", "https://mtgpod.example")).toBe("https://mtgpod.example/signin");
    expect(googleLinkReturnUrl("https://mtgpod.example")).toBe("https://mtgpod.example/me/settings");
  });

  it("turns Google's and the server's error codes into plain words", () => {
    expect(googleAuthErrorMessage("access_denied")).toMatch(/cancelled/i);
    expect(googleAuthErrorMessage("access_denied", "link")).toMatch(/cancelled/i);
    expect(googleAuthErrorMessage("google_name_unavailable")).toMatch(/account ID/);
    expect(googleAuthErrorMessage("GOOGLE_NAME_UNAVAILABLE")).toMatch(/account ID/);
    expect(googleAuthErrorMessage("email_does_not_match")).toMatch(/different email/);
    expect(googleAuthErrorMessage("account_not_linked")).toMatch(/already exists/);
    expect(googleAuthErrorMessage("account_already_linked_to_different_user")).toMatch(/another account/);
    expect(googleAuthErrorMessage("something_new")).toMatch(/did not finish/);
    expect(googleAuthErrorMessage("something_new", "link")).toMatch(/linking did not finish/);
    expect(googleAuthErrorMessage(null)).toBeUndefined();
    expect(googleAuthErrorMessage("")).toBeUndefined();
  });
});
