import { expect, it } from "vitest";
import { computeCatering, type GuestForCatering } from "@/lib/catering";

const guest: GuestForCatering = {
  id: "guest-1",
  userType: "COUPLE",
  primaryGuestName: "Ada",
  secondaryGuestName: "Bo",
  tertiaryGuestName: null,
  acceptanceStatus: "ACCEPTED",
  primaryAcceptanceStatus: "ACCEPTED",
  secondaryAcceptanceStatus: "ACCEPTED",
  tertiaryAcceptanceStatus: null,
  respondedAt: "2027-01-01T00:00:00Z",
  primaryDietary: ["VEGAN"],
  primaryDietaryNotes: null,
  secondaryDietary: [],
  secondaryDietaryNotes: "nuts",
  tertiaryDietary: [],
  tertiaryDietaryNotes: null,
  dietaryAnswered: true,
  children: [
    { id: "a", name: "Kit", age: 1, dietary: [], dietaryPreferences: null, needsMeal: false },
    { id: "b", name: "Mo", age: 8, dietary: ["VEGAN"], dietaryPreferences: null, needsMeal: true },
  ],
};

it("counts meals and needs for everyone coming", () => {
  const catering = computeCatering([guest]);

  expect(catering).toMatchObject({
    adultMeals: 2,
    childMeals: 1,
    notesCount: 1,
    unansweredCount: 0,
  });
  expect(catering.requirementCounts).toContainEqual({ requirement: "VEGAN", count: 2 });
});

it("includes a third adult", () => {
  const catering = computeCatering([
    {
      ...guest,
      userType: "THREE_ADULTS",
      tertiaryGuestName: "Cy",
      tertiaryAcceptanceStatus: "ACCEPTED",
      tertiaryDietary: ["GLUTEN_FREE"],
    },
  ]);
  expect(catering.adultMeals).toBe(3);
  expect(catering.requirementCounts).toContainEqual({ requirement: "GLUTEN_FREE", count: 1 });
});

it("leaves out anyone who isn't coming", () => {
  const partnerOnly = computeCatering([{ ...guest, primaryAcceptanceStatus: "DECLINED" }]);
  expect(partnerOnly.diners.map((diner) => diner.name)).toEqual(["Bo", "Kit", "Mo"]);

  const nobody = computeCatering([
    {
      ...guest,
      acceptanceStatus: "DECLINED",
      primaryAcceptanceStatus: "DECLINED",
      secondaryAcceptanceStatus: "DECLINED",
    },
  ]);
  expect(nobody.diners).toEqual([]);
});

it("flags people we never asked, and allows them a meal", () => {
  const catering = computeCatering([
    {
      ...guest,
      dietaryAnswered: false,
      children: [{ ...guest.children[0], needsMeal: null }],
    },
  ]);
  expect(catering).toMatchObject({ childMeals: 1, unansweredCount: 3 });
});
