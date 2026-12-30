import { useState } from "react";
import ChildrenFields from "@/components/rsvp/ChildrenFields";
import RadioPair from "@/components/rsvp/RadioPair";
import RoomFields from "@/components/rsvp/RoomFields";
import { Button, Input, WarningNote } from "@/components/ui/form";
import { type RunSubmit, SubmitError } from "@/components/ui/useSubmit";
import { readError } from "@/lib/read-error";
import { RSVP_DEADLINE_LABEL } from "@/lib/rsvp-deadline";
import {
  type Choice,
  findFormProblem,
  getFormState,
  initialFormValues,
  type RsvpFormValues,
  toSubmission,
} from "@/lib/rsvp-form";
import type { Invitation } from "@/lib/rsvp-types";

const SECTION_CLASS = "mt-10 space-y-6 border-t border-white/10 pt-8";

function AttendanceQuestion({
  name,
  id,
  choice,
  onChange,
}: {
  name: string;
  id: string;
  choice: Choice;
  onChange: (choice: Choice) => void;
}) {
  return (
    <div className="space-y-3">
      <p className="font-medium">{name}</p>
      <RadioPair
        name={id}
        value={choice === "ACCEPTED"}
        onChange={(accepted) => onChange(accepted ? "ACCEPTED" : "DECLINED")}
        yesLabel="Happily accepts"
        noLabel="Regretfully declines"
      />
    </div>
  );
}

type RsvpFormProps = {
  guest: Invitation;
  isSubmitting: boolean;
  submit: RunSubmit;
  onSubmitted: (guest: Invitation) => void;
};

/** The answers start from `guest` when the form opens; mount it afresh for each edit. */
export default function RsvpForm({ guest, isSubmitting, submit, onSubmitted }: RsvpFormProps) {
  const [values, setValues] = useState(() => initialFormValues(guest));
  const { isAttending, showRoom, releasesRoom, needsRoomDecision, needsNights } = getFormState(
    guest,
    values,
  );

  function update(changes: Partial<RsvpFormValues>) {
    setValues((current) => ({ ...current, ...changes }));
  }

  function handlePrimaryChoice(primaryChoice: Choice) {
    update(
      primaryChoice === "DECLINED"
        ? // A plus one can only come with the primary guest.
          { primaryChoice, bringingPlusOne: false, plusOneName: "" }
        : { primaryChoice },
    );
  }

  function handleSubmit() {
    return submit(async () => {
      const problem = findFormProblem(guest, values);
      if (problem) throw new SubmitError(problem);

      const response = await fetch("/api/rsvp/me/finalize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toSubmission(guest, values)),
      });

      if (!response.ok) {
        throw new SubmitError(await readError(response, "Could not finalize RSVP."));
      }

      const data = (await response.json()) as { guest: Invitation };
      onSubmitted(data.guest);
    }, "Could not finalize RSVP.");
  }

  return (
    <>
      <div className="mt-4 space-y-6">
        <h2 className="text-2xl font-serif italic">Your invitation</h2>

        <AttendanceQuestion
          id="primaryChoice"
          name={guest.primaryGuestName}
          choice={values.primaryChoice}
          onChange={handlePrimaryChoice}
        />

        {guest.userType === "COUPLE" && guest.secondaryGuestName ? (
          <AttendanceQuestion
            id="secondaryChoice"
            name={guest.secondaryGuestName}
            choice={values.secondaryChoice}
            onChange={(secondaryChoice) => update({ secondaryChoice })}
          />
        ) : null}

        {guest.userType === "SINGLE_WITH_PLUS_ONE" ? (
          <div className="space-y-3">
            <p className="font-medium">Will you bring a plus one?</p>
            <RadioPair
              name="bringingPlusOne"
              value={values.bringingPlusOne}
              onChange={(bringingPlusOne) => update({ bringingPlusOne })}
              yesDisabled={values.primaryChoice === "DECLINED"}
            />
            {values.primaryChoice === "DECLINED" ? (
              <p className="text-sm text-white/75">
                Plus one is only available when the primary guest accepts.
              </p>
            ) : null}
            {values.bringingPlusOne ? (
              <Input
                value={values.plusOneName}
                onChange={(event) => update({ plusOneName: event.target.value })}
                placeholder="Plus one full name"
                required
              />
            ) : null}
          </div>
        ) : null}
      </div>

      {isAttending ? (
        <div className={SECTION_CLASS}>
          <h2 className="text-2xl font-serif italic">Are you bringing children?</h2>
          <RadioPair
            name="bringingChildren"
            value={values.bringingChildren}
            onChange={(bringingChildren) => update({ bringingChildren })}
          />
          {values.bringingChildren ? (
            <ChildrenFields
              items={values.children}
              onChange={(children) => update({ children })}
            />
          ) : null}
        </div>
      ) : null}

      {showRoom && guest.room ? (
        <div className={SECTION_CLASS}>
          <RoomFields
            room={guest.room}
            decision={values.roomDecision}
            nights={values.nights}
            onDecisionChange={(roomDecision) => update({ roomDecision })}
            onNightsChange={(nights) => update({ nights })}
          />
        </div>
      ) : null}

      <div className="mt-10 space-y-4 border-t border-white/10 pt-8">
        <h2 className="text-2xl font-serif italic">Finalize your RSVP</h2>
        <p className="text-white/85">
          {isAttending
            ? `Everything looks good: submit when you're ready. If anything changes, you can come back and edit your RSVP until ${RSVP_DEADLINE_LABEL}.`
            : `We're sorry you won't be able to join us. If you change your mind, you can come back and edit your RSVP until ${RSVP_DEADLINE_LABEL}.`}
        </p>
        {releasesRoom ? (
          <WarningNote>
            Completing this RSVP will release your reserved room so we can offer it to someone
            else. You won&apos;t be able to reclaim it from this page afterward.
          </WarningNote>
        ) : null}
        {needsRoomDecision ? (
          <WarningNote>
            Choose whether you want the offered room above before completing your RSVP.
          </WarningNote>
        ) : null}
        {showRoom && values.roomDecision === "DECLINED" ? (
          <WarningNote>
            Declining this room will release it so we can offer it to someone else. You
            won&apos;t be able to reclaim it from this page afterward.
          </WarningNote>
        ) : null}
        {needsNights ? (
          <WarningNote>
            Select at least one night above so we know when you need the room. You can&apos;t
            complete your RSVP until a night is chosen.
          </WarningNote>
        ) : null}
        <Button
          variant="primary"
          onClick={handleSubmit}
          disabled={isSubmitting || needsRoomDecision || needsNights}
        >
          {isSubmitting ? "Submitting..." : "Complete RSVP"}
        </Button>
      </div>
    </>
  );
}
