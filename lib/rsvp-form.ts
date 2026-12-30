import { hasActiveRoomOffer, type NightChoices, type RoomDecision } from "@/lib/room-offer";
import { wantsWholeWeekend } from "@/lib/room-nights";
import { deriveAggregateStatus } from "@/lib/rsvp-status";
import type { RsvpSubmissionBody } from "@/lib/rsvp-submission";
import type { Invitation } from "@/lib/rsvp-types";

export type Choice = "ACCEPTED" | "DECLINED";

export type ChildValues = {
  id?: string;
  name: string;
  /** Kept as typed, so a blank age isn't mistaken for 0. */
  age: string;
  dietaryPreferences: string;
};

export type RsvpFormValues = {
  primaryChoice: Choice;
  secondaryChoice: Choice;
  bringingPlusOne: boolean;
  plusOneName: string;
  bringingChildren: boolean;
  children: ChildValues[];
  roomDecision: RoomDecision | null;
  nights: NightChoices;
};

function initialRoomDecision(guest: Invitation): RoomDecision | null {
  if (!guest.roomId || guest.roomOfferStatus !== "ACCEPTED") return null;
  return wantsWholeWeekend(guest) ? "FULL_WEEKEND" : "SELECTED_NIGHTS";
}

export function initialFormValues(guest: Invitation): RsvpFormValues {
  const primaryChoice = guest.primaryAcceptanceStatus === "DECLINED" ? "DECLINED" : "ACCEPTED";

  return {
    primaryChoice,
    secondaryChoice: guest.secondaryAcceptanceStatus === "DECLINED" ? "DECLINED" : "ACCEPTED",
    bringingPlusOne:
      guest.userType === "SINGLE_WITH_PLUS_ONE" &&
      primaryChoice === "ACCEPTED" &&
      Boolean(guest.secondaryGuestName),
    plusOneName: guest.secondaryGuestName ?? "",
    bringingChildren: Boolean(guest.bringingChildren),
    children: guest.children.map((child) => ({
      id: child.id,
      name: child.name,
      age: String(child.age),
      dietaryPreferences: child.dietaryPreferences ?? "",
    })),
    roomDecision: initialRoomDecision(guest),
    nights: {
      friday: Boolean(guest.wantsFridayNight),
      saturday: Boolean(guest.wantsSaturdayNight),
      sunday: Boolean(guest.wantsSundayNight),
    },
  };
}

/** Which parts of the form apply, given the answers so far. */
export function getFormState(guest: Invitation, values: RsvpFormValues) {
  // A plus one can only come with the primary guest, so only partners count here.
  const isAttending =
    deriveAggregateStatus(
      guest.userType === "COUPLE"
        ? [values.primaryChoice, values.secondaryChoice]
        : [values.primaryChoice],
    ) === "ACCEPTED";
  const hasRoomOffer = Boolean(guest.room) && hasActiveRoomOffer(guest);
  const showRoom = isAttending && hasRoomOffer;
  const { friday, saturday, sunday } = values.nights;

  return {
    isAttending,
    showRoom,
    releasesRoom: hasRoomOffer && !isAttending,
    needsRoomDecision: showRoom && !values.roomDecision,
    needsNights:
      showRoom && values.roomDecision === "SELECTED_NIGHTS" && !friday && !saturday && !sunday,
  };
}

function isValidChildAge(age: string) {
  const value = Number(age);
  return age.trim() !== "" && Number.isInteger(value) && value >= 0 && value <= 17;
}

/** The first problem to show the guest, or null when the form can be sent. */
export function findFormProblem(guest: Invitation, values: RsvpFormValues) {
  const { isAttending, needsRoomDecision, needsNights } = getFormState(guest, values);

  if (
    guest.userType === "SINGLE_WITH_PLUS_ONE" &&
    values.bringingPlusOne &&
    !values.plusOneName.trim()
  ) {
    return "Please provide the name of your plus one.";
  }

  if (isAttending && values.bringingChildren) {
    if (values.children.length === 0) {
      return "Please add at least one child or select no children.";
    }
    if (values.children.some((child) => !child.name.trim() || !isValidChildAge(child.age))) {
      return "Please give each child's name and their age in whole years, from 0 to 17.";
    }
  }

  if (needsRoomDecision) return "Please choose whether you want the offered room.";
  if (needsNights) return "Please select at least one night for the room.";
  return null;
}

function secondGuestAnswers(guest: Invitation, values: RsvpFormValues) {
  if (guest.userType === "COUPLE") {
    return {
      secondaryGuestName: guest.secondaryGuestName,
      secondaryAcceptanceStatus: values.secondaryChoice,
    };
  }

  if (guest.userType === "SINGLE_WITH_PLUS_ONE") {
    return {
      bringingPlusOne: values.bringingPlusOne,
      secondaryGuestName: values.bringingPlusOne ? values.plusOneName : null,
    };
  }

  return {};
}

export function toSubmission(guest: Invitation, values: RsvpFormValues): RsvpSubmissionBody {
  const { isAttending, showRoom } = getFormState(guest, values);

  return {
    primaryAcceptanceStatus: values.primaryChoice,
    ...secondGuestAnswers(guest, values),
    bringingChildren: isAttending ? values.bringingChildren : undefined,
    children:
      isAttending && values.bringingChildren
        ? values.children.map((child) => ({
            name: child.name.trim(),
            age: Number(child.age),
            dietaryPreferences: child.dietaryPreferences.trim() || null,
          }))
        : [],
    roomDecision: (showRoom && values.roomDecision) || undefined,
    nights: showRoom && values.roomDecision === "SELECTED_NIGHTS" ? values.nights : undefined,
  };
}
