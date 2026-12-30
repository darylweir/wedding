import type { DietaryRequirement } from "@/lib/rsvp-types";

export const DIETARY_LABELS: Record<DietaryRequirement, string> = {
  VEGETARIAN: "Vegetarian",
  VEGAN: "Vegan",
  GLUTEN_FREE: "Gluten free",
  LACTOSE_INTOLERANT: "Lactose intolerant",
};

export const DIETARY_REQUIREMENTS = [
  "VEGETARIAN",
  "VEGAN",
  "GLUTEN_FREE",
  "LACTOSE_INTOLERANT",
] as const satisfies readonly DietaryRequirement[];

/** Children older than this are assumed to need a meal. */
const MAX_AGE_TO_ASK_ABOUT_MEAL = 3;

export function asksAboutMeal(age: number) {
  return age <= MAX_AGE_TO_ASK_ABOUT_MEAL;
}

/** Drop repeats, and count a vegan only as vegan so the caterer's totals don't overlap. */
export function normalizeDietary(requirements: readonly DietaryRequirement[]) {
  return DIETARY_REQUIREMENTS.filter(
    (requirement) =>
      requirements.includes(requirement) &&
      !(requirement === "VEGETARIAN" && requirements.includes("VEGAN")),
  );
}

/** For example "Vegan, Gluten free, nut allergy", or null when there is nothing to say. */
export function describeDietary(requirements: DietaryRequirement[], notes: string | null) {
  const parts = requirements.map((requirement) => DIETARY_LABELS[requirement]);
  if (notes) parts.push(notes);
  return parts.length > 0 ? parts.join(", ") : null;
}
