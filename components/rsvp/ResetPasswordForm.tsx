"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Button, Input } from "@/components/ui/form";
import { SubmitError, useSubmit } from "@/components/ui/useSubmit";
import { postJson } from "@/lib/post-json";
import { readError } from "@/lib/read-error";

type ResetPasswordFormProps = {
  token: string;
  username: string;
};

export default function ResetPasswordForm({ token, username }: ResetPasswordFormProps) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const { isSubmitting, error, submit } = useSubmit();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    return submit(async () => {
      const response = await postJson("/api/rsvp/auth/reset-password", { token, password });
      if (!response.ok) {
        throw new SubmitError(await readError(response, "Could not set your password."));
      }

      // They're logged in now. Replace this page, because its link no longer works.
      router.replace("/rsvp");
    }, "Could not set your password. Please try again.");
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h2 className="text-2xl font-serif italic">Choose a new password</h2>
      <p className="text-sm text-white/85">
        Your username is <span className="font-medium text-white">{username}</span>
      </p>
      {/* Lets password managers update the right login. */}
      <input type="hidden" name="username" autoComplete="username" value={username} />
      <label className="block text-sm text-white/90" htmlFor="new-password">
        New password (at least 8 characters)
      </label>
      <Input
        id="new-password"
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        minLength={8}
        maxLength={128}
        required
      />
      <Button type="submit" variant="primary" disabled={isSubmitting}>
        {isSubmitting ? "Saving..." : "Set password"}
      </Button>
      {error ? <p role="alert" className="text-sm text-rose-300">{error}</p> : null}
    </form>
  );
}
