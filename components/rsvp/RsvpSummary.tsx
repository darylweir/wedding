import Image from "next/image";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/form";
import { describeDietary } from "@/lib/dietary";
import { formatNames } from "@/lib/guest-name";
import { formatNights } from "@/lib/room-nights";
import { hasActiveRoomOffer } from "@/lib/room-offer";
import type { FormStep } from "@/lib/rsvp-form";
import type { AcceptanceStatus, DietaryRequirement, Invitation } from "@/lib/rsvp-types";

const STATUS_LABELS: Record<AcceptanceStatus, string> = {
  ACCEPTED: "Happily accepts",
  DECLINED: "Regretfully declines",
  PENDING: "Pending",
};

function describeRoomAnswer(guest: Invitation) {
  switch (guest.roomOfferStatus) {
    case "REJECTED":
      return "Declined room offer";
    case "OFFERED":
      return "Response needed";
    case "ACCEPTED":
      return formatNights(guest, {
        wholeWeekend: "Whole weekend (Friday to Monday)",
        unspecified: "Accepted room offer",
        night: (day) => `${day} night`,
      });
    default:
      return null;
  }
}

function SummarySection({
  title,
  onChange,
  children,
}: {
  title: string;
  onChange?: () => void;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm uppercase tracking-wide text-white/60">{title}</p>
        {onChange ? (
          <button
            type="button"
            onClick={onChange}
            aria-label={`Change ${title.toLowerCase()}`}
            className="text-sm text-rose-200 underline underline-offset-2"
          >
            Change
          </button>
        ) : null}
      </div>
      {children}
    </div>
  );
}

function PersonRow({ name, answer }: { name: string; answer: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-sm border border-white/10 px-3 py-2 text-sm">
      <span>{name}</span>
      <span className="min-w-0 break-words text-right text-white/80">{answer}</span>
    </div>
  );
}

function listFood(guest: Invitation) {
  const describe = (requirements: DietaryRequirement[], notes: string | null) =>
    describeDietary(requirements, notes) ??
    (guest.dietaryAnswered ? "No dietary requirements" : "Not given yet");

  const people: Array<{ key: string; name: string; answer: string }> = [];
  if (guest.primaryAcceptanceStatus === "ACCEPTED") {
    people.push({
      key: "primary",
      name: guest.primaryGuestName,
      answer: describe(guest.primaryDietary, guest.primaryDietaryNotes),
    });
  }
  if (guest.secondaryGuestName && guest.secondaryAcceptanceStatus === "ACCEPTED") {
    people.push({
      key: "secondary",
      name: guest.secondaryGuestName,
      answer: describe(guest.secondaryDietary, guest.secondaryDietaryNotes),
    });
  }
  if (guest.tertiaryGuestName && guest.tertiaryAcceptanceStatus === "ACCEPTED") {
    people.push({
      key: "tertiary",
      name: guest.tertiaryGuestName,
      answer: describe(guest.tertiaryDietary, guest.tertiaryDietaryNotes),
    });
  }
  for (const child of guest.children) {
    people.push({
      key: child.id,
      name: child.name,
      answer:
        child.needsMeal === false
          ? "No meal needed"
          : describe(child.dietary, child.dietaryPreferences),
    });
  }
  return people;
}

type RsvpDetailsProps = {
  guest: Invitation;
  /** Shows a "Change" button on each section. */
  onChangeStep?: (step: FormStep) => void;
};

/** A household's answers, shown both before sending and afterwards. */
export function RsvpDetails({ guest, onChangeStep }: RsvpDetailsProps) {
  const roomAnswer = describeRoomAnswer(guest);
  const offeredRoom = hasActiveRoomOffer(guest) ? guest.room : null;
  const isAttending =
    guest.primaryAcceptanceStatus === "ACCEPTED" ||
    guest.secondaryAcceptanceStatus === "ACCEPTED" ||
    guest.tertiaryAcceptanceStatus === "ACCEPTED";
  const changeStep = (step: FormStep) => onChangeStep && (() => onChangeStep(step));

  return (
    <div className="space-y-4 rounded-md border border-white/20 bg-[#0f1724]/50 p-4">
      <SummarySection title="Guests" onChange={changeStep("guests")}>
        <div className="mt-2 space-y-2">
          <PersonRow
            name={guest.primaryGuestName}
            answer={STATUS_LABELS[guest.primaryAcceptanceStatus]}
          />
          {guest.secondaryGuestName && guest.secondaryAcceptanceStatus ? (
            <PersonRow
              name={guest.secondaryGuestName}
              answer={
                guest.userType === "SINGLE_WITH_PLUS_ONE"
                  ? "Plus one"
                  : STATUS_LABELS[guest.secondaryAcceptanceStatus]
              }
            />
          ) : null}
          {guest.tertiaryGuestName && guest.tertiaryAcceptanceStatus ? (
            <PersonRow
              name={guest.tertiaryGuestName}
              answer={STATUS_LABELS[guest.tertiaryAcceptanceStatus]}
            />
          ) : null}
          {guest.children.map((child) => (
            <PersonRow key={child.id} name={child.name} answer={`Child, age ${child.age}`} />
          ))}
          {isAttending && guest.children.length === 0 ? (
            <p className="text-sm text-white/80">No children attending.</p>
          ) : null}
        </div>
      </SummarySection>
      {isAttending ? (
        <SummarySection title="Food" onChange={changeStep("food")}>
          <div className="mt-2 space-y-2">
            {listFood(guest).map(({ key, name, answer }) => (
              <PersonRow key={key} name={name} answer={answer} />
            ))}
          </div>
        </SummarySection>
      ) : null}
      {roomAnswer ? (
        <SummarySection
          title="Accommodation"
          // Someone who isn't coming has no room step to go back to.
          onChange={isAttending && guest.room ? changeStep("room") : undefined}
        >
          <div className="mt-2 flex items-center gap-4 text-sm text-white/80">
            {offeredRoom ? (
              <Image
                src={offeredRoom.photos[0].src}
                alt={offeredRoom.photos[0].alt}
                sizes="6rem"
                className="h-16 w-24 shrink-0 rounded object-cover"
              />
            ) : null}
            <div className="min-w-0 space-y-1">
              {offeredRoom ? <p className="font-medium text-white">{offeredRoom.name}</p> : null}
              <p>{roomAnswer}</p>
              {offeredRoom && guest.roomSharers.length > 0 ? (
                <p>Shared with {formatNames(guest.roomSharers)}</p>
              ) : null}
            </div>
          </div>
        </SummarySection>
      ) : null}
    </div>
  );
}

type RsvpSummaryProps = {
  guest: Invitation;
  /** Null once RSVPs have closed. */
  onEdit: ((step: FormStep) => void) | null;
  isSubmitting: boolean;
};

export default function RsvpSummary({ guest, onEdit, isSubmitting }: RsvpSummaryProps) {
  const hasOpenOffer = hasActiveRoomOffer(guest) && guest.roomOfferStatus === "OFFERED";

  return (
    <div className="mt-4 space-y-6">
      <h2 className="text-2xl font-serif italic">Your submitted RSVP</h2>
      <RsvpDetails guest={guest} />
      <p className="break-words text-sm text-white/80">
        Contact email: {guest.email ?? "Not given"}
      </p>

      {onEdit && guest.room && hasOpenOffer ? (
        <div className="rounded-md border border-amber-300/40 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">
          <p>
            We&apos;ve reserved a room for you at Logie. Please let us know whether you&apos;d
            like it.
          </p>
          <button
            type="button"
            // Anyone who replied before we asked about food needs that step first.
            onClick={() => onEdit(guest.dietaryAnswered ? "room" : "guests")}
            disabled={isSubmitting}
            className="mt-3 rounded-md border border-amber-200/50 bg-amber-200/15 px-4 py-2 font-medium text-amber-50 transition hover:bg-amber-200/25 disabled:opacity-50"
          >
            Respond to room offer
          </button>
        </div>
      ) : null}

      {onEdit ? (
        <Button
          variant="outline"
          className="px-4 py-2 text-sm text-white/90"
          onClick={() => onEdit("guests")}
          disabled={isSubmitting}
        >
          Edit my RSVP
        </Button>
      ) : null}
    </div>
  );
}
