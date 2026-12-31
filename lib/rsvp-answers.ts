import { describeDietary } from "@/lib/dietary";
import { formatNights } from "@/lib/room-nights";
import type { AcceptanceStatus, DietaryRequirement, Invitation } from "@/lib/rsvp-types";

/** An invitation's answers, whether its dates are still `Date`s or already JSON. */
export type InvitationAnswers = Omit<Invitation, "respondedAt">;

type PersonAnswer = { key: string; name: string; answer: string };

const STATUS_LABELS: Record<AcceptanceStatus, string> = {
  ACCEPTED: "Happily accepts",
  DECLINED: "Regretfully declines",
  PENDING: "Pending",
};

export function isAnyoneAttending(guest: InvitationAnswers) {
  return (
    guest.primaryAcceptanceStatus === "ACCEPTED" ||
    guest.secondaryAcceptanceStatus === "ACCEPTED" ||
    guest.tertiaryAcceptanceStatus === "ACCEPTED"
  );
}

export function listAttendance(guest: InvitationAnswers): PersonAnswer[] {
  const people = [
    {
      key: "primary",
      name: guest.primaryGuestName,
      answer: STATUS_LABELS[guest.primaryAcceptanceStatus],
    },
  ];
  if (guest.secondaryGuestName && guest.secondaryAcceptanceStatus) {
    people.push({
      key: "secondary",
      name: guest.secondaryGuestName,
      answer:
        guest.userType === "SINGLE_WITH_PLUS_ONE"
          ? "Plus one"
          : STATUS_LABELS[guest.secondaryAcceptanceStatus],
    });
  }
  if (guest.tertiaryGuestName && guest.tertiaryAcceptanceStatus) {
    people.push({
      key: "tertiary",
      name: guest.tertiaryGuestName,
      answer: STATUS_LABELS[guest.tertiaryAcceptanceStatus],
    });
  }
  for (const child of guest.children) {
    people.push({ key: child.id, name: child.name, answer: `Child, age ${child.age}` });
  }
  return people;
}

export function listFood(guest: InvitationAnswers): PersonAnswer[] {
  const describe = (requirements: DietaryRequirement[], notes: string | null) =>
    describeDietary(requirements, notes) ??
    (guest.dietaryAnswered ? "No dietary requirements" : "Not given yet");

  const people: PersonAnswer[] = [];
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

export function describeRoomAnswer(guest: InvitationAnswers) {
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
