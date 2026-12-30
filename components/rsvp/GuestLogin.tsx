import { type FormEvent, useState } from "react";
import { Button, Input } from "@/components/ui/form";
import { type RunSubmit, SubmitError } from "@/components/ui/useSubmit";
import { readError } from "@/lib/read-error";

type GuestLoginProps = {
  initialUsername: string;
  isSubmitting: boolean;
  submit: RunSubmit;
  onLoggedIn: () => Promise<void>;
};

function postJson(url: string, body: object) {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export default function GuestLogin({
  initialUsername,
  isSubmitting,
  submit,
  onLoggedIn,
}: GuestLoginProps) {
  const [username, setUsername] = useState(initialUsername);
  const [password, setPassword] = useState("");
  /** Null until the username has been looked up. */
  const [passwordIsSet, setPasswordIsSet] = useState<boolean | null>(null);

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
      <Button type="submit" variant="primary" disabled={isSubmitting}>
        {isSubmitting ? labels.busy : labels.action}
      </Button>
    </form>
  );
}
