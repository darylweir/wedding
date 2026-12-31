"use client";

import { Button } from "@/components/ui/form";
import { SubmitError, useSubmit } from "@/components/ui/useSubmit";
import { readError } from "@/lib/read-error";

type AdminConfirmationEmailProps = {
  guestId: string;
  email: string | null;
  hasResponded: boolean;
};

function describeState(email: string | null, hasResponded: boolean) {
  if (!hasResponded) return "This guest hasn't sent their RSVP yet.";
  if (!email) {
    return "This guest hasn't given an email address. They can add one by editing their RSVP, which also sends the confirmation.";
  }
  return "Emails this guest their saved answers. Unsaved changes on this page aren't included.";
}

export default function AdminConfirmationEmail({
  guestId,
  email,
  hasResponded,
}: AdminConfirmationEmailProps) {
  const { isSubmitting, error, success, setSuccess, submit } = useSubmit();

  async function handleSend() {
    if (!window.confirm(`Send the RSVP confirmation to ${email}?`)) return;

    const fallbackError = "Could not send the confirmation.";
    await submit(async () => {
      const response = await fetch(`/api/admin/rsvps/${guestId}/send-confirmation`, {
        method: "POST",
      });
      if (!response.ok) throw new SubmitError(await readError(response, fallbackError));

      const sent = (await response.json()) as { email: string };
      setSuccess(`Confirmation sent to ${sent.email}.`);
    }, fallbackError);
  }

  return (
    <div className="space-y-2 rounded-md border border-white/10 bg-[#0f1724] p-4">
      <p className="break-words text-sm text-white/90">Contact email: {email ?? "Not given yet"}</p>
      <p className="text-xs text-white/70">{describeState(email, hasResponded)}</p>
      {error ? <p role="alert" className="text-sm text-rose-300">{error}</p> : null}
      {success ? <p role="status" className="text-sm text-emerald-300">{success}</p> : null}
      <Button
        onClick={handleSend}
        variant="primary"
        disabled={!email || !hasResponded || isSubmitting}
      >
        {isSubmitting ? "Sending..." : "Send confirmation email"}
      </Button>
    </div>
  );
}
