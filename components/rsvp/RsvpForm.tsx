import { type FormEvent, useEffect, useRef, useState } from "react";
import ChildrenFields from "@/components/rsvp/ChildrenFields";
import FoodFields from "@/components/rsvp/FoodFields";
import RadioPair from "@/components/rsvp/RadioPair";
import RoomFields from "@/components/rsvp/RoomFields";
import { RsvpDetails } from "@/components/rsvp/RsvpSummary";
import { Button, Field, Input, WarningNote } from "@/components/ui/form";
import { type RunSubmit, SubmitError } from "@/components/ui/useSubmit";
import { readError } from "@/lib/read-error";
import { RSVP_DEADLINE_LABEL } from "@/lib/rsvp-deadline";
import {
  type Choice,
  findFormProblem,
  findStepProblem,
  type FormStep,
  getFormState,
  initialFormValues,
  newChild,
  previewInvitation,
  reachableStep,
  type RsvpFormValues,
  toSubmission,
} from "@/lib/rsvp-form";
import { hasNamedSecondGuest, type Invitation } from "@/lib/rsvp-types";

const STEP_TITLES: Record<FormStep, string> = {
  guests: "Who's coming?",
  food: "Food",
  room: "Your room at Logie",
  confirm: "Check and send",
};

/** Kept in the browser history, so its back button moves between steps. */
type StepHistory = { rsvpStep?: FormStep; rsvpDepth?: number } | null;

function historyDepth() {
  return (window.history.state as StepHistory)?.rsvpDepth ?? 0;
}

function AttendanceQuestion({
  name,
  id,
  choice,
  onChange,
}: {
  name: string;
  id: string;
  choice: Choice | null;
  onChange: (choice: Choice) => void;
}) {
  return (
    <div className="space-y-3">
      <p className="font-medium">{name}</p>
      <RadioPair
        name={id}
        label={name}
        value={choice && choice === "ACCEPTED"}
        onChange={(accepted) => onChange(accepted ? "ACCEPTED" : "DECLINED")}
        yesLabel="Happily accepts"
        noLabel="Regretfully declines"
      />
    </div>
  );
}

type StepProps = {
  guest: Invitation;
  values: RsvpFormValues;
  onChange: (changes: Partial<RsvpFormValues>) => void;
};

function GuestsStep({ guest, values, onChange }: StepProps) {
  const { asksPlusOne, isAttending } = getFormState(guest, values);

  return (
    <>
      <AttendanceQuestion
        id="primaryChoice"
        name={guest.primaryGuestName}
        choice={values.primaryChoice}
        onChange={(primaryChoice) => onChange({ primaryChoice })}
      />

      {hasNamedSecondGuest(guest.userType) && guest.secondaryGuestName ? (
        <AttendanceQuestion
          id="secondaryChoice"
          name={guest.secondaryGuestName}
          choice={values.secondaryChoice}
          onChange={(secondaryChoice) => onChange({ secondaryChoice })}
        />
      ) : null}

      {guest.userType === "THREE_ADULTS" && guest.tertiaryGuestName ? (
        <AttendanceQuestion
          id="tertiaryChoice"
          name={guest.tertiaryGuestName}
          choice={values.tertiaryChoice}
          onChange={(tertiaryChoice) => onChange({ tertiaryChoice })}
        />
      ) : null}

      {asksPlusOne ? (
        <div className="space-y-3">
          <p className="font-medium">Will you bring a plus one?</p>
          <RadioPair
            name="bringingPlusOne"
            label="Will you bring a plus one?"
            value={values.bringingPlusOne}
            onChange={(bringingPlusOne) => onChange({ bringingPlusOne })}
          />
          {values.bringingPlusOne ? (
            <Field label="Plus one's full name">
              <Input
                value={values.plusOneName}
                maxLength={120}
                onChange={(event) => onChange({ plusOneName: event.target.value })}
              />
            </Field>
          ) : null}
        </div>
      ) : null}

      {isAttending ? (
        <div className="space-y-3 border-t border-white/10 pt-6">
          <p className="font-medium">Are you bringing children?</p>
          <RadioPair
            name="bringingChildren"
            label="Are you bringing children?"
            value={values.bringingChildren}
            onChange={(bringingChildren) =>
              onChange({
                bringingChildren,
                children:
                  bringingChildren && values.children.length === 0
                    ? [newChild()]
                    : values.children,
              })
            }
          />
          {values.bringingChildren ? (
            <ChildrenFields
              items={values.children}
              onChange={(children) => onChange({ children })}
            />
          ) : null}
        </div>
      ) : null}
    </>
  );
}

function ConfirmStep({
  guest,
  values,
  onChange,
  onGoTo,
}: StepProps & { onGoTo: (step: FormStep) => void }) {
  const { isAttending, showRoom, releasesRoom } = getFormState(guest, values);

  return (
    <>
      <RsvpDetails guest={previewInvitation(guest, values)} onChangeStep={onGoTo} />

      <div className="space-y-4">
        <Field label={isAttending ? "Email address" : "Email address (optional)"}>
          <Input
            type="email"
            autoComplete="email"
            maxLength={254}
            value={values.email}
            onChange={(event) => onChange({ email: event.target.value })}
          />
        </Field>
        <p className="text-sm text-white/75">
          We&apos;ll only use this to contact you about the wedding, for example if plans change.
        </p>
      </div>

      <p className="text-white/85">
        {isAttending
          ? `If anything changes, you can come back and edit your RSVP until ${RSVP_DEADLINE_LABEL}.`
          : `We're sorry you won't be able to join us. If you change your mind, you can come back and edit your RSVP until ${RSVP_DEADLINE_LABEL}.`}
      </p>
      {releasesRoom ? (
        <WarningNote>
          Completing this RSVP will release your reserved room so we can offer it to someone else.
          You won&apos;t be able to reclaim it from this page afterward.
        </WarningNote>
      ) : null}
      {showRoom && values.roomDecision === "DECLINED" ? (
        <WarningNote>
          Declining the room will release it so we can offer it to someone else. You won&apos;t be
          able to reclaim it from this page afterward.
        </WarningNote>
      ) : null}
    </>
  );
}

type RsvpFormProps = {
  guest: Invitation;
  initialStep: FormStep;
  isSubmitting: boolean;
  submit: RunSubmit;
  clearMessages: () => void;
  onSubmitted: (guest: Invitation) => void;
};

/** The answers start from `guest` when the form opens; mount it afresh for each edit. */
export default function RsvpForm({
  guest,
  initialStep,
  isSubmitting,
  submit,
  clearMessages,
  onSubmitted,
}: RsvpFormProps) {
  const [values, setValues] = useState(() => initialFormValues(guest));
  const [step, setStep] = useState(() => reachableStep(guest, values, initialStep));
  const headingRef = useRef<HTMLHeadingElement>(null);
  // Editing opens from a button further down the page, so scroll up to the form then too.
  const shownStep = useRef(guest.respondedAt ? null : step);
  const { steps } = getFormState(guest, values);
  const stepIndex = steps.indexOf(step);

  function update(changes: Partial<RsvpFormValues>) {
    setValues((current) => ({ ...current, ...changes }));
  }

  function goTo(nextStep: FormStep) {
    if (nextStep === step) return;
    window.history.pushState({ rsvpStep: nextStep, rsvpDepth: historyDepth() + 1 }, "");
    setStep(nextStep);
  }

  function handleGoTo(nextStep: FormStep) {
    clearMessages();
    goTo(nextStep);
  }

  useEffect(() => {
    function handlePopState(event: PopStateEvent) {
      const requested = (event.state as StepHistory)?.rsvpStep ?? initialStep;
      clearMessages();
      // Answers may have changed, or been lost to a page refresh, since that step was shown.
      setStep(reachableStep(guest, values, requested));
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [guest, values, initialStep, clearMessages]);

  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: "start" });
  }, [step]);

  async function send() {
    const problem = findFormProblem(guest, values);
    if (problem) {
      goTo(problem.step);
      throw new SubmitError(problem.message);
    }

    const response = await fetch("/api/rsvp/me/finalize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(toSubmission(guest, values)),
    });

    if (!response.ok) {
      throw new SubmitError(await readError(response, "Could not send your RSVP."));
    }

    const data = (await response.json()) as { guest: Invitation };
    // Drop the steps from the history, so going back leaves the page as usual.
    const depth = historyDepth();
    if (depth > 0) window.history.go(-depth);
    onSubmitted(data.guest);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    return submit(async () => {
      if (step === "confirm") return send();

      const problem = findStepProblem(guest, values, step);
      if (problem) throw new SubmitError(problem);
      goTo(steps[stepIndex + 1]);
    }, "Could not send your RSVP.");
  }

  const stepProps = { guest, values, onChange: update };

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-6">
      <div>
        <p className="text-sm text-white/60">
          Step {stepIndex + 1} of {steps.length}
        </p>
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="scroll-mt-32 text-2xl font-serif italic outline-none"
        >
          {STEP_TITLES[step]}
        </h2>
      </div>

      {step === "guests" ? <GuestsStep {...stepProps} /> : null}
      {step === "food" ? <FoodFields {...stepProps} /> : null}
      {step === "room" && guest.room ? (
        <RoomFields
          room={guest.room}
          sharers={guest.roomSharers}
          decision={values.roomDecision}
          nights={values.nights}
          onDecisionChange={(roomDecision) => update({ roomDecision })}
          onNightsChange={(nights) => update({ nights })}
        />
      ) : null}
      {step === "confirm" ? <ConfirmStep {...stepProps} onGoTo={handleGoTo} /> : null}

      <div className="flex flex-wrap gap-3 border-t border-white/10 pt-6">
        {stepIndex > 0 ? (
          <Button
            variant="outline"
            className="px-4 py-2 text-white/90"
            onClick={() => handleGoTo(steps[stepIndex - 1])}
            disabled={isSubmitting}
          >
            Back
          </Button>
        ) : null}
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          {step !== "confirm" ? "Continue" : isSubmitting ? "Sending..." : "Send RSVP"}
        </Button>
      </div>
    </form>
  );
}
