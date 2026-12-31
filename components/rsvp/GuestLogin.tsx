import { type FormEvent, useState } from "react";
import { Button, Input } from "@/components/ui/form";
import { type RunSubmit, SubmitError, useSubmit } from "@/components/ui/useSubmit";
import { CONTACT_EMAIL } from "@/lib/contact";
import { postJson } from "@/lib/post-json";
import { readError } from "@/lib/read-error";

type GuestLoginProps = {
  initialUsername: string;
  isSubmitting: boolean;
  submit: RunSubmit;
  clearMessages: () => void;
  onLoggedIn: () => Promise<void>;
};

export default function GuestLogin({
  initialUsername,
  isSubmitting,
  submit,
  clearMessages,
  onLoggedIn,
}: GuestLoginProps) {
  const [username, setUsername] = useState(initialUsername);
  const [password, setPassword] = useState("");
  /** Null until the username has been looked up. */
  const [passwordIsSet, setPasswordIsSet] = useState<boolean | null>(null);
  const [resetStatus, setResetStatus] = useState<"SENT" | "NO_EMAIL" | null>(null);
  // Separate from logging in, so sending a link doesn't make the login button look busy.
  const reset = useSubmit();

  function handleLookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    return submit(async () => {
      const response = await postJson("/api/rsvp/auth/lookup", { username: username.trim() });

      if (!response.ok) {
        throw new SubmitError(
          response.status === 429
            ? "Too many attempts. Please wait 15 minutes and try again."
            : "We couldn't find that username. Please check your invitation details.",
        );
      }

      const data = (await response.json()) as { passwordIsSet: boolean };
      setPasswordIsSet(data.passwordIsSet);
    }, "Could not start RSVP. Please try again.");
  }

  function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    return submit(async () => {
      const response = await postJson(
        passwordIsSet ? "/api/rsvp/auth/login" : "/api/rsvp/auth/setup",
        { username: username.trim(), password },
      );

      if (!response.ok) {
        throw new SubmitError(
          passwordIsSet && response.status !== 429
            ? "Login failed. Please check your password."
            : await readError(response, "Could not set your password."),
        );
      }

      await onLoggedIn();
    }, "Authentication failed. Please try again.");
  }

  function handleForgotPassword() {
    clearMessages();
    setResetStatus(null);

    return reset.submit(async () => {
      const response = await postJson("/api/rsvp/auth/forgot-password", {
        username: username.trim(),
      });

      if (!response.ok) {
        throw new SubmitError(await readError(response, "Could not send a reset link."));
      }

      const data = (await response.json()) as { status: "SENT" | "NO_EMAIL" };
      setResetStatus(data.status);
    }, "Could not send a reset link. Please try again.");
  }

  if (passwordIsSet === null) {
    return (
      <form onSubmit={handleLookup} className="space-y-4">
        <h2 className="text-2xl font-serif italic">Start your RSVP</h2>
        <label className="block text-sm text-white/90" htmlFor="username">
          Username from your invitation
        </label>
        <Input
          id="username"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          required
        />
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          {isSubmitting ? "Checking..." : "Continue"}
        </Button>
      </form>
    );
  }

  const labels = passwordIsSet
    ? { title: "Log in to RSVP", action: "Log in", busy: "Logging in..." }
    : { title: "Set your RSVP password", action: "Set password", busy: "Saving..." };

  return (
    <form onSubmit={handleAuth} className="space-y-4">
      <h2 className="text-2xl font-serif italic">{labels.title}</h2>
      <label className="block text-sm text-white/90" htmlFor="guest-password">
        Password
      </label>
      <Input
        id="guest-password"
        type="password"
        autoComplete={passwordIsSet ? "current-password" : "new-password"}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        minLength={passwordIsSet ? 1 : 8}
        required
      />
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          {isSubmitting ? labels.busy : labels.action}
        </Button>
        {passwordIsSet ? (
          <button
            type="button"
            className="text-sm text-white/85 underline hover:text-white disabled:opacity-50"
            onClick={handleForgotPassword}
            disabled={isSubmitting || reset.isSubmitting}
          >
            {reset.isSubmitting ? "Sending reset link..." : "Forgot your password?"}
          </button>
        ) : null}
      </div>
      {reset.error ? <p role="alert" className="text-sm text-rose-300">{reset.error}</p> : null}
      <div role="status" className="text-sm">
        {resetStatus === "SENT" ? (
          <p className="text-emerald-300">
            We&apos;ve sent a reset link to the email address on your RSVP. It works for one hour.
            If you can&apos;t see it, check your spam folder.
          </p>
        ) : null}
        {resetStatus === "NO_EMAIL" ? (
          <p className="text-amber-100">
            We don&apos;t have an email address for you. Please email{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="underline hover:text-white">
              {CONTACT_EMAIL}
            </a>{" "}
            or text us, and we&apos;ll reset your password.
          </p>
        ) : null}
      </div>
    </form>
  );
}
