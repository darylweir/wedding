"use client";

import { useEffect, useState } from "react";
import GuestLogin from "@/components/rsvp/GuestLogin";
import RsvpForm from "@/components/rsvp/RsvpForm";
import RsvpSummary from "@/components/rsvp/RsvpSummary";
import { Button } from "@/components/ui/form";
import { SubmitError, useSubmit } from "@/components/ui/useSubmit";
import { isRsvpClosed, RSVP_CLOSED_MESSAGE } from "@/lib/rsvp-deadline";
import type { FormStep } from "@/lib/rsvp-form";
import type { Invitation } from "@/lib/rsvp-types";

async function fetchInvitation() {
  const response = await fetch("/api/rsvp/me");
  if (!response.ok) return null;
  const data = (await response.json()) as { guest: Invitation };
  return data.guest;
}

export default function GuestRsvpFlow() {
  const [guest, setGuest] = useState<Invitation | null>(null);
  const [lastUsername, setLastUsername] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [initialStep, setInitialStep] = useState<FormStep>("guests");
  const { isSubmitting, error, success, setSuccess, clearMessages, submit } = useSubmit();

  const isClosed = isRsvpClosed();
  const showSummary = Boolean(guest?.respondedAt) && (!isEditing || isClosed);

  useEffect(() => {
    fetchInvitation()
      .then(setGuest)
      .catch(() => undefined);
  }, []);

  async function handleLoggedIn() {
    const invitation = await fetchInvitation();
    if (!invitation) {
      throw new SubmitError("Logged in, but could not load your invitation.");
    }
    setGuest(invitation);
  }

  function handleEdit(step: FormStep) {
    clearMessages();
    setInitialStep(step);
    setIsEditing(true);
  }

  function handleSubmitted(updatedGuest: Invitation) {
    setGuest(updatedGuest);
    setIsEditing(false);
    setInitialStep("guests");
    setSuccess("RSVP complete. Thank you!");
  }

  function handleLogout() {
    return submit(async () => {
      await fetch("/api/rsvp/auth/logout", { method: "POST" });
      setLastUsername(guest?.username ?? "");
      setGuest(null);
      setIsEditing(false);
      setInitialStep("guests");
      setSuccess("Logged out. You can sign in with another invitation.");
    }, "Could not log out. Please try again.");
  }

  return (
    <div className="w-full max-w-3xl rounded-xl border border-white/20 bg-white/10 p-6 sm:p-8 text-left text-white">
      {guest ? (
        <>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-md border border-white/20 bg-[#0f1724]/60 px-4 py-3">
            <p className="text-sm text-white/85">
              Logged in as <span className="font-medium text-white">{guest.username}</span>
            </p>
            <Button
              variant="outline"
              className="px-3 py-1.5 text-sm text-white/90"
              onClick={handleLogout}
              disabled={isSubmitting}
            >
              Logout
            </Button>
          </div>

          {showSummary ? (
            <RsvpSummary
              guest={guest}
              onEdit={isClosed ? null : handleEdit}
              isSubmitting={isSubmitting}
            />
          ) : null}

          {isClosed ? <p className="mt-6 text-white/85">{RSVP_CLOSED_MESSAGE}</p> : null}

          {!showSummary && !isClosed ? (
            <RsvpForm
              guest={guest}
              initialStep={initialStep}
              isSubmitting={isSubmitting}
              submit={submit}
              clearMessages={clearMessages}
              onSubmitted={handleSubmitted}
            />
          ) : null}
        </>
      ) : (
        <GuestLogin
          initialUsername={lastUsername}
          isSubmitting={isSubmitting}
          submit={submit}
          clearMessages={clearMessages}
          onLoggedIn={handleLoggedIn}
        />
      )}

      {error ? <p role="alert" className="mt-5 text-sm text-rose-300">{error}</p> : null}
      {success ? <p role="status" className="mt-5 text-sm text-emerald-300">{success}</p> : null}
    </div>
  );
}
