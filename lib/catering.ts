import { DIETARY_REQUIREMENTS } from "@/lib/dietary";
import { adultStatusesForGuest } from "@/lib/rsvp-summary";
import type { AdminGuest, DietaryRequirement } from "@/lib/rsvp-types";

export type GuestForCatering = Pick<
  AdminGuest,
  | "id"
  | "userType"
  | "primaryGuestName"
  | "secondaryGuestName"
  | "tertiaryGuestName"
  | "acceptanceStatus"
  | "primaryAcceptanceStatus"
  | "secondaryAcceptanceStatus"
  | "tertiaryAcceptanceStatus"
  | "respondedAt"
  | "primaryDietary"
  | "primaryDietaryNotes"
  | "secondaryDietary"
  | "secondaryDietaryNotes"
  | "tertiaryDietary"
  | "tertiaryDietaryNotes"
  | "dietaryAnswered"
  | "children"
>;

export type Diner = {
  key: string;
  rsvpId: string;
  name: string;
  /** Null for adults. */
  age: number | null;
  needsMeal: boolean;
  requirements: DietaryRequirement[];
  notes: string | null;
  /** False when we never asked, so blank answers can't be read as "none". */
  answered: boolean;
};

function dinersFor(guest: GuestForCatering): Diner[] {
  const [primaryStatus, secondStatus, thirdStatus] = adultStatusesForGuest(guest);
  const shared = { rsvpId: guest.id, answered: guest.dietaryAnswered };
  const diners: Diner[] = [];

  if (primaryStatus === "ACCEPTED") {
    diners.push({
      ...shared,
      key: `${guest.id}-primary`,
      name: guest.primaryGuestName,
      age: null,
      needsMeal: true,
      requirements: guest.primaryDietary,
      notes: guest.primaryDietaryNotes,
    });
  }

  if (secondStatus === "ACCEPTED") {
    diners.push({
      ...shared,
      key: `${guest.id}-secondary`,
      name: guest.secondaryGuestName ?? "Second guest",
      age: null,
      needsMeal: true,
      requirements: guest.secondaryDietary,
      notes: guest.secondaryDietaryNotes,
    });
  }

  if (thirdStatus === "ACCEPTED") {
    diners.push({
      ...shared,
      key: `${guest.id}-tertiary`,
      name: guest.tertiaryGuestName ?? "Third guest",
      age: null,
      needsMeal: true,
      requirements: guest.tertiaryDietary,
      notes: guest.tertiaryDietaryNotes,
    });
  }

  if (guest.acceptanceStatus === "ACCEPTED") {
    for (const child of guest.children) {
      diners.push({
        ...shared,
        key: child.id,
        name: child.name,
        age: child.age,
        // Better to order a meal too many when we haven't asked.
        needsMeal: child.needsMeal ?? true,
        requirements: child.dietary,
        notes: child.dietaryPreferences,
      });
    }
  }

  return diners;
}

/** Meals and dietary needs for everyone who has accepted. */
export function computeCatering(guests: GuestForCatering[]) {
  const diners = guests.flatMap(dinersFor);
  const eating = diners.filter((diner) => diner.needsMeal);

  return {
    diners,
    adultMeals: eating.filter((diner) => diner.age === null).length,
    childMeals: eating.filter((diner) => diner.age !== null).length,
    requirementCounts: DIETARY_REQUIREMENTS.map((requirement) => ({
      requirement,
      count: eating.filter((diner) => diner.requirements.includes(requirement)).length,
    })),
    notesCount: eating.filter((diner) => diner.notes).length,
    unansweredCount: diners.filter((diner) => !diner.answered).length,
  };
}
