import { asksAboutMeal, normalizeDietary } from "@/lib/dietary";
import { hasActiveRoomOffer, type NightChoices, type RoomDecision } from "@/lib/room-offer";
import { wantsWholeWeekend } from "@/lib/room-nights";
import type { RsvpSubmissionBody } from "@/lib/rsvp-submission";
import { type DietaryRequirement, hasNamedSecondGuest, type Invitation } from "@/lib/rsvp-types";

export type Choice = "ACCEPTED" | "DECLINED";

export type DietaryValues = {
  requirements: DietaryRequirement[];
  notes: string;
};

export type ChildValues = {
  id?: string;
  name: string;
  /** Kept as typed, so a blank age isn't mistaken for 0. */
  age: string;
  dietary: DietaryValues;
  /** Null until answered. Only asked for very young children. */
  needsMeal: boolean | null;
};

/** Answers are null until the guest makes a choice. */
export type RsvpFormValues = {
  primaryChoice: Choice | null;
  secondaryChoice: Choice | null;
  tertiaryChoice: Choice | null;
  bringingPlusOne: boolean | null;
  plusOneName: string;
  bringingChildren: boolean | null;
  children: ChildValues[];
  primaryDietary: DietaryValues;
  secondaryDietary: DietaryValues;
  tertiaryDietary: DietaryValues;
  roomDecision: RoomDecision | null;
  nights: NightChoices;
  email: string;
};

export type FormStep = "guests" | "food" | "room" | "confirm";

export function newChild(): ChildValues {
  return { name: "", age: "", dietary: { requirements: [], notes: "" }, needsMeal: null };
}

function initialChoice(status: Invitation["secondaryAcceptanceStatus"]): Choice | null {
  return status === "ACCEPTED" || status === "DECLINED" ? status : null;
}

function initialRoomDecision(guest: Invitation): RoomDecision | null {
  if (!guest.roomId || guest.roomOfferStatus !== "ACCEPTED") return null;
  return wantsWholeWeekend(guest) ? "FULL_WEEKEND" : "SELECTED_NIGHTS";
}

export function initialFormValues(guest: Invitation): RsvpFormValues {
  const primaryChoice = initialChoice(guest.primaryAcceptanceStatus);

  return {
    primaryChoice,
    secondaryChoice: initialChoice(guest.secondaryAcceptanceStatus),
    tertiaryChoice: initialChoice(guest.tertiaryAcceptanceStatus),
    // The admin may have named the plus one in advance, which isn't an answer.
    bringingPlusOne:
      primaryChoice === "ACCEPTED" && guest.respondedAt
        ? Boolean(guest.secondaryGuestName)
        : null,
    plusOneName: guest.secondaryGuestName ?? "",
    bringingChildren: guest.bringingChildren,
    children: guest.children.map((child) => ({
      id: child.id,
      name: child.name,
      age: String(child.age),
      dietary: { requirements: child.dietary, notes: child.dietaryPreferences ?? "" },
      needsMeal: child.needsMeal,
    })),
    primaryDietary: {
      requirements: guest.primaryDietary,
      notes: guest.primaryDietaryNotes ?? "",
    },
    secondaryDietary: {
      requirements: guest.secondaryDietary,
      notes: guest.secondaryDietaryNotes ?? "",
    },
    tertiaryDietary: {
      requirements: guest.tertiaryDietary,
      notes: guest.tertiaryDietaryNotes ?? "",
    },
    roomDecision: initialRoomDecision(guest),
    nights: {
      friday: Boolean(guest.wantsFridayNight),
      saturday: Boolean(guest.wantsSaturdayNight),
      sunday: Boolean(guest.wantsSundayNight),
    },
    email: guest.email ?? "",
  };
}

function isValidChildAge(age: string) {
  const value = Number(age);
  return age.trim() !== "" && Number.isInteger(value) && value >= 0 && value <= 17;
}

export function asksAboutChildMeal(child: ChildValues) {
  return isValidChildAge(child.age) && asksAboutMeal(Number(child.age));
}

/** Which parts of the form apply, given the answers so far. */
export function getFormState(guest: Invitation, values: RsvpFormValues) {
  const asksSecond = hasNamedSecondGuest(guest.userType);
  const asksThird = guest.userType === "THREE_ADULTS";
  const primaryIsComing = values.primaryChoice === "ACCEPTED";
  const asksPlusOne = guest.userType === "SINGLE_WITH_PLUS_ONE" && primaryIsComing;
  const secondIsComing = asksSecond
    ? values.secondaryChoice === "ACCEPTED"
    : asksPlusOne && values.bringingPlusOne === true;
  const thirdIsComing = asksThird && values.tertiaryChoice === "ACCEPTED";

  const everyoneAnswered =
    values.primaryChoice !== null &&
    (!asksSecond || values.secondaryChoice !== null) &&
    (!asksThird || values.tertiaryChoice !== null) &&
    (!asksPlusOne || values.bringingPlusOne !== null);
  const isAttending = everyoneAnswered && (primaryIsComing || secondIsComing || thirdIsComing);
  const isDeclining = everyoneAnswered && !isAttending;

  const hasRoomOffer = Boolean(guest.room) && hasActiveRoomOffer(guest);

  // Until everyone has answered, list the steps they'd see if they come.
  const steps: FormStep[] = ["guests"];
  if (!isDeclining) {
    steps.push("food");
    if (hasRoomOffer) steps.push("room");
  }
  steps.push("confirm");

  return {
    primaryIsComing,
    secondIsComing,
    thirdIsComing,
    asksPlusOne,
    everyoneAnswered,
    isAttending,
    isDeclining,
    showRoom: isAttending && hasRoomOffer,
    releasesRoom: hasRoomOffer && isDeclining,
    steps,
  };
}

function findGuestsProblem(guest: Invitation, values: RsvpFormValues) {
  const { everyoneAnswered, secondIsComing, isAttending } = getFormState(guest, values);

  if (!everyoneAnswered) {
    if (guest.userType === "COUPLE") return "Please answer for both of you.";
    if (guest.userType === "THREE_ADULTS") return "Please answer for all three of you.";
    return values.primaryChoice === null
      ? "Please tell us whether you can come."
      : "Please tell us whether you're bringing a plus one.";
  }

  if (
    guest.userType === "SINGLE_WITH_PLUS_ONE" &&
    secondIsComing &&
    !values.plusOneName.trim()
  ) {
    return "Please provide the name of your plus one.";
  }

  if (!isAttending) return null;
  if (values.bringingChildren === null) return "Please tell us whether you're bringing children.";
  if (!values.bringingChildren) return null;

  if (values.children.length === 0) {
    return "Please add at least one child or select no children.";
  }
  if (values.children.some((child) => !child.name.trim() || !isValidChildAge(child.age))) {
    return "Please give each child's name and their age in whole years, from 0 to 17.";
  }
  return null;
}

function findFoodProblem(values: RsvpFormValues) {
  if (!values.bringingChildren) return null;
  const child = values.children.find(
    (item) => asksAboutChildMeal(item) && item.needsMeal === null,
  );
  return child ? `Please tell us whether ${child.name.trim()} needs a meal.` : null;
}

function findRoomProblem(values: RsvpFormValues) {
  const { friday, saturday, sunday } = values.nights;
  if (!values.roomDecision) return "Please choose whether you want the offered room.";
  if (values.roomDecision === "SELECTED_NIGHTS" && !friday && !saturday && !sunday) {
    return "Please select at least one night for the room.";
  }
  return null;
}

function findConfirmProblem(guest: Invitation, values: RsvpFormValues) {
  const email = values.email.trim();
  if (!email) {
    return getFormState(guest, values).isAttending
      ? "Please give an email address so we can contact you."
      : null;
  }
  // Only a rough check for typos: the server has the final say.
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? null : "Please enter a valid email address.";
}

/** What the guest still needs to fix on one step, or null when they can move on. */
export function findStepProblem(guest: Invitation, values: RsvpFormValues, step: FormStep) {
  switch (step) {
    case "guests":
      return findGuestsProblem(guest, values);
    case "food":
      return findFoodProblem(values);
    case "room":
      return findRoomProblem(values);
    case "confirm":
      return findConfirmProblem(guest, values);
  }
}

/** The first problem in the whole form and where to fix it, or null when it can be sent. */
export function findFormProblem(guest: Invitation, values: RsvpFormValues) {
  for (const step of getFormState(guest, values).steps) {
    const message = findStepProblem(guest, values, step);
    if (message) return { step, message };
  }
  return null;
}

/** The requested step, or an earlier one if that still needs answers. */
export function reachableStep(
  guest: Invitation,
  values: RsvpFormValues,
  requested: FormStep,
): FormStep {
  const { steps } = getFormState(guest, values);
  for (const step of steps) {
    if (step === requested || findStepProblem(guest, values, step)) return step;
  }
  return "confirm";
}

function otherGuestAnswers(guest: Invitation, values: RsvpFormValues) {
  if (hasNamedSecondGuest(guest.userType)) {
    return {
      secondaryGuestName: guest.secondaryGuestName,
      secondaryAcceptanceStatus: values.secondaryChoice,
      tertiaryAcceptanceStatus:
        guest.userType === "THREE_ADULTS" ? values.tertiaryChoice : undefined,
    };
  }

  if (guest.userType === "SINGLE_WITH_PLUS_ONE") {
    const { secondIsComing } = getFormState(guest, values);
    return {
      bringingPlusOne: secondIsComing,
      secondaryGuestName: secondIsComing ? values.plusOneName.trim() : null,
    };
  }

  return {};
}

function dietaryAnswers({ requirements, notes }: DietaryValues, isEating: boolean) {
  return isEating
    ? { requirements: normalizeDietary(requirements), notes: notes.trim() || null }
    : { requirements: [], notes: null };
}

/** The request to send. Call it only once findFormProblem finds nothing. */
export function toSubmission(guest: Invitation, values: RsvpFormValues) {
  const { isAttending, showRoom, primaryIsComing, secondIsComing, thirdIsComing } = getFormState(
    guest,
    values,
  );
  const primary = dietaryAnswers(values.primaryDietary, primaryIsComing);
  const secondary = dietaryAnswers(values.secondaryDietary, secondIsComing);
  const tertiary = dietaryAnswers(values.tertiaryDietary, thirdIsComing);

  return {
    email: values.email.trim() || null,
    primaryAcceptanceStatus: values.primaryChoice ?? "DECLINED",
    ...otherGuestAnswers(guest, values),
    primaryDietary: primary.requirements,
    primaryDietaryNotes: primary.notes,
    secondaryDietary: secondary.requirements,
    secondaryDietaryNotes: secondary.notes,
    tertiaryDietary: tertiary.requirements,
    tertiaryDietaryNotes: tertiary.notes,
    bringingChildren: isAttending ? Boolean(values.bringingChildren) : undefined,
    children:
      isAttending && values.bringingChildren
        ? values.children.map((child) => {
            const needsMeal = asksAboutChildMeal(child) ? child.needsMeal : true;
            const dietary = dietaryAnswers(child.dietary, needsMeal !== false);
            return {
              name: child.name.trim(),
              age: Number(child.age),
              needsMeal,
              dietary: dietary.requirements,
              dietaryPreferences: dietary.notes,
            };
          })
        : [],
    roomDecision: (showRoom && values.roomDecision) || undefined,
    nights: showRoom && values.roomDecision === "SELECTED_NIGHTS" ? values.nights : undefined,
  } satisfies RsvpSubmissionBody;
}

/** The invitation as it will look once these answers are saved, for the guest to review. */
export function previewInvitation(guest: Invitation, values: RsvpFormValues): Invitation {
  const { isAttending, showRoom, releasesRoom, secondIsComing } = getFormState(guest, values);
  const submission = toSubmission(guest, values);
  const hasNamedSecond = hasNamedSecondGuest(guest.userType);
  const hasThird = guest.userType === "THREE_ADULTS";
  const wholeWeekend = values.roomDecision === "FULL_WEEKEND";
  const declinesRoom = releasesRoom || (showRoom && values.roomDecision === "DECLINED");

  return {
    ...guest,
    email: submission.email,
    primaryAcceptanceStatus: submission.primaryAcceptanceStatus,
    secondaryGuestName: hasNamedSecond
      ? guest.secondaryGuestName
      : secondIsComing
        ? values.plusOneName.trim()
        : null,
    secondaryAcceptanceStatus: hasNamedSecond
      ? values.secondaryChoice
      : secondIsComing
        ? "ACCEPTED"
        : null,
    tertiaryGuestName: hasThird ? guest.tertiaryGuestName : null,
    tertiaryAcceptanceStatus: hasThird ? values.tertiaryChoice : null,
    primaryDietary: submission.primaryDietary,
    primaryDietaryNotes: submission.primaryDietaryNotes,
    secondaryDietary: submission.secondaryDietary,
    secondaryDietaryNotes: submission.secondaryDietaryNotes,
    tertiaryDietary: submission.tertiaryDietary,
    tertiaryDietaryNotes: submission.tertiaryDietaryNotes,
    dietaryAnswered: isAttending,
    bringingChildren: submission.bringingChildren ?? null,
    children: submission.children.map((child, index) => ({ ...child, id: `child-${index}` })),
    ...(declinesRoom
      ? { roomId: null, roomOfferStatus: "REJECTED" as const }
      : showRoom
        ? {
            roomOfferStatus: "ACCEPTED" as const,
            wantsFridayNight: wholeWeekend || values.nights.friday,
            wantsSaturdayNight: wholeWeekend || values.nights.saturday,
            wantsSundayNight: wholeWeekend || values.nights.sunday,
          }
        : null),
  };
}
