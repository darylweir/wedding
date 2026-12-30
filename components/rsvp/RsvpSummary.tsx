import type { ReactNode } from "react";
import { Button } from "@/components/ui/form";
import { formatNights } from "@/lib/room-nights";
import { hasActiveRoomOffer } from "@/lib/room-offer";
import type { AcceptanceStatus, Invitation } from "@/lib/rsvp-types";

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

function SummarySection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-sm uppercase tracking-wide text-white/60">{title}</p>
      {children}
    </div>
  );
}

function PersonRow({ name, answer }: { name: string; answer: string }) {
  return (
    <div className="flex items-center justify-between rounded-sm border border-white/10 px-3 py-2 text-sm">
      <span>{name}</span>
      <span className="text-white/80">{answer}</span>
    </div>
  );
}

function ChildrenSummary({ guest }: { guest: Invitation }) {
  if (!guest.bringingChildren || guest.children.length === 0) {
    return (
      <p className="mt-2 text-sm text-white/80">
        {guest.bringingChildren ? "Children will attend." : "No children attending."}
      </p>
    );
  }

  return (
    <div className="mt-2 space-y-2">
      {guest.children.map((child) => (
        <div key={child.id} className="rounded-sm border border-white/10 px-3 py-2 text-sm">
          <p className="font-medium">{child.name}</p>
          <p className="text-white/80">Age: {child.age}</p>
          {child.dietaryPreferences ? (
            <p className="text-white/80">Dietary: {child.dietaryPreferences}</p>
          ) : null}
        </div>
      ))}
    </div>
  );
}

type RsvpSummaryProps = {
  guest: Invitation;
  /** Null once RSVPs have closed. */
  onEdit: (() => void) | null;
  isSubmitting: boolean;
};

export default function RsvpSummary({ guest, onEdit, isSubmitting }: RsvpSummaryProps) {
  const roomAnswer = describeRoomAnswer(guest);
  const offeredRoom = hasActiveRoomOffer(guest) ? guest.room : null;

  return (
    <div className="mt-4 space-y-6">
      <h2 className="text-2xl font-serif italic">Your submitted RSVP</h2>
      <div className="space-y-4 rounded-md border border-white/20 bg-[#0f1724]/50 p-4">
        <SummarySection title="Invite summary">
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
          </div>
        </SummarySection>
        <SummarySection title="Children">
          <ChildrenSummary guest={guest} />
        </SummarySection>
        {roomAnswer ? (
          <SummarySection title="Accommodation">
            <div className="mt-2 space-y-1 text-sm text-white/80">
              {offeredRoom ? <p className="font-medium text-white">{offeredRoom.name}</p> : null}
              <p>{roomAnswer}</p>
            </div>
          </SummarySection>
        ) : null}
      </div>

      {onEdit && offeredRoom && guest.roomOfferStatus === "OFFERED" ? (
        <div className="rounded-md border border-amber-300/40 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">
          <p>
            We&apos;ve reserved a room for you at Logie. Please let us know whether you&apos;d
            like it.
          </p>
          <button
            type="button"
            onClick={onEdit}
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
          onClick={onEdit}
          disabled={isSubmitting}
        >
          Edit my RSVP
        </Button>
      ) : null}
    </div>
  );
}
