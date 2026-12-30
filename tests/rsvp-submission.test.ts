import { describe, expect, it } from "vitest";
import {
  resolveSubmission,
  type RsvpSubmissionBody,
  submissionSchema,
} from "@/lib/rsvp-submission";

type Household = Parameters<typeof resolveSubmission>[0];

const single: Household = {
  userType: "SINGLE",
  secondaryGuestName: null,
  tertiaryGuestName: null,
  roomId: null,
  roomOfferStatus: "NONE",
};
const couple: Household = { ...single, userType: "COUPLE", secondaryGuestName: "Bo" };
const trio: Household = {
  ...couple,
  userType: "THREE_ADULTS",
  tertiaryGuestName: "Cy",
};
const plusOne: Household = { ...single, userType: "SINGLE_WITH_PLUS_ONE" };
const withRoom = (household: Household): Household => ({
  ...household,
  roomId: "room-1",
  roomOfferStatus: "OFFERED",
});

const accept: RsvpSubmissionBody = {
  email: "ada@example.com",
  primaryAcceptanceStatus: "ACCEPTED",
  bringingChildren: false,
};
const decline: RsvpSubmissionBody = { primaryAcceptanceStatus: "DECLINED" };

function submit(household: Household, body: RsvpSubmissionBody) {
  return resolveSubmission(household, submissionSchema.parse(body));
}

describe("who is coming", () => {
  it("saves a single guest's answer", () => {
    expect(submit(single, accept).guest.acceptanceStatus).toBe("ACCEPTED");
    expect(submit(single, decline).guest).toMatchObject({
      acceptanceStatus: "DECLINED",
      bringingChildren: null,
    });
  });

  it("counts a couple as attending when only one of them is", () => {
    const { guest } = submit(couple, {
      ...accept,
      primaryAcceptanceStatus: "DECLINED",
      secondaryAcceptanceStatus: "ACCEPTED",
    });

    expect(guest).toMatchObject({
      acceptanceStatus: "ACCEPTED",
      primaryAcceptanceStatus: "DECLINED",
      secondaryAcceptanceStatus: "ACCEPTED",
    });
  });

  it("keeps the invited partner's name", () => {
    const { guest } = submit(couple, {
      ...accept,
      secondaryAcceptanceStatus: "ACCEPTED",
      secondaryGuestName: "Someone Else",
    });

    expect(guest.secondaryGuestName).toBe("Bo");
  });

  it("needs an answer for both halves of a couple", () => {
    expect(() => submit(couple, accept)).toThrow(/everyone invited/);
  });

  it("saves an answer for each of three adults", () => {
    const body = { ...decline, email: "cy@example.com", bringingChildren: false };
    const { guest } = submit(trio, {
      ...body,
      secondaryAcceptanceStatus: "DECLINED",
      tertiaryAcceptanceStatus: "ACCEPTED",
      tertiaryDietary: ["VEGAN"],
    });

    expect(guest).toMatchObject({
      acceptanceStatus: "ACCEPTED",
      secondaryGuestName: "Bo",
      secondaryAcceptanceStatus: "DECLINED",
      tertiaryGuestName: "Cy",
      tertiaryAcceptanceStatus: "ACCEPTED",
      tertiaryDietary: ["VEGAN"],
    });
    expect(() => submit(trio, { ...body, secondaryAcceptanceStatus: "DECLINED" })).toThrow(
      /everyone invited/,
    );
  });

  it("saves a named plus one as accepted, and clears one who is dropped", () => {
    const named = submit(plusOne, {
      ...accept,
      bringingPlusOne: true,
      secondaryGuestName: " Sam ",
    });
    expect(named.guest).toMatchObject({
      secondaryGuestName: "Sam",
      secondaryAcceptanceStatus: "ACCEPTED",
    });

    const dropped = submit(
      { ...plusOne, secondaryGuestName: "Sam" },
      { ...accept, bringingPlusOne: false },
    );
    expect(dropped.guest).toMatchObject({
      secondaryGuestName: null,
      secondaryAcceptanceStatus: null,
    });
  });

  it("rejects a plus one who is unnamed or coming alone", () => {
    expect(() => submit(plusOne, accept)).toThrow(/confirm whether/);
    expect(() => submit(plusOne, { ...accept, bringingPlusOne: true })).toThrow(/name of your/);
    expect(() =>
      submit(plusOne, { ...decline, bringingPlusOne: true, secondaryGuestName: "Sam" }),
    ).toThrow(/primary guest accepts/);
  });
});

describe("children", () => {
  const child = { name: "Kit", age: 3, dietaryPreferences: "", needsMeal: true };

  it("saves children when someone is attending", () => {
    const result = submit(single, { ...accept, bringingChildren: true, children: [child] });

    expect(result.guest.bringingChildren).toBe(true);
    expect(result.children).toEqual([
      { name: "Kit", age: 3, dietary: [], dietaryPreferences: null, needsMeal: true },
    ]);
  });

  it("saves none when the guest answers no", () => {
    expect(submit(single, { ...accept, children: [child] }).children).toEqual([]);
  });

  it("rejects missing or unexpected details", () => {
    expect(() => submit(single, { ...accept, bringingChildren: undefined })).toThrow(
      /children question/,
    );
    expect(() => submit(single, { ...accept, bringingChildren: true })).toThrow(/add children/);
    expect(() => submit(single, { ...decline, children: [child] })).toThrow(/only needed/);
  });
});

describe("food and contact details", () => {
  it("saves dietary needs only for people who are coming", () => {
    const { guest } = submit(couple, {
      ...accept,
      secondaryAcceptanceStatus: "DECLINED",
      primaryDietary: ["VEGETARIAN", "VEGAN", "GLUTEN_FREE"],
      primaryDietaryNotes: " nuts ",
      secondaryDietary: ["VEGAN"],
      secondaryDietaryNotes: "shellfish",
    });

    expect(guest).toMatchObject({
      primaryDietary: ["VEGAN", "GLUTEN_FREE"],
      primaryDietaryNotes: "nuts",
      secondaryDietary: [],
      secondaryDietaryNotes: null,
      dietaryAnswered: true,
    });
  });

  it("asks about meals for the youngest children and assumes one for the rest", () => {
    const save = (age: number, needsMeal?: boolean) =>
      submit(single, {
        ...accept,
        bringingChildren: true,
        children: [{ name: "Kit", age, needsMeal, dietary: ["VEGAN"] }],
      }).children[0];

    expect(() => save(3)).toThrow(/Kit needs a meal/);
    expect(save(3, false)).toMatchObject({ needsMeal: false, dietary: [] });
    expect(save(4, false)).toMatchObject({ needsMeal: true, dietary: ["VEGAN"] });
  });

  it("needs an email address from anyone coming", () => {
    expect(() => submit(single, { ...accept, email: "" })).toThrow(/email address/);
    expect(submissionSchema.safeParse({ ...accept, email: "nope" }).error?.issues[0].message).toBe(
      "Please enter a valid email address",
    );
    expect(submit(single, decline).guest).toMatchObject({ email: null, dietaryAnswered: false });
  });
});

describe("room offers", () => {
  it("leaves the room alone when there is no offer", () => {
    expect(submit(single, accept).guest).not.toHaveProperty("roomId");
  });

  it("needs a decision while an offer is open", () => {
    expect(() => submit(withRoom(single), accept)).toThrow(/want the offered room/);
  });

  it("accepts the whole weekend or chosen nights", () => {
    expect(
      submit(withRoom(single), { ...accept, roomDecision: "FULL_WEEKEND" }).guest,
    ).toMatchObject({
      roomId: "room-1",
      roomOfferStatus: "ACCEPTED",
      wantsFridayNight: true,
      wantsSaturdayNight: true,
      wantsSundayNight: true,
    });

    expect(
      submit(withRoom(single), {
        ...accept,
        roomDecision: "SELECTED_NIGHTS",
        nights: { friday: false, saturday: true, sunday: false },
      }).guest,
    ).toMatchObject({
      roomOfferStatus: "ACCEPTED",
      wantsFridayNight: false,
      wantsSaturdayNight: true,
      wantsSundayNight: false,
    });
  });

  it("rejects chosen nights with none selected", () => {
    const nights = { friday: false, saturday: false, sunday: false };
    const body = { ...accept, roomDecision: "SELECTED_NIGHTS" as const };

    expect(submissionSchema.safeParse(body).success).toBe(false);
    expect(submissionSchema.safeParse({ ...body, nights }).success).toBe(false);
  });

  it.each([
    ["the guest turns it down", { ...accept, roomDecision: "DECLINED" as const }],
    ["nobody is coming", decline],
  ])("releases the room when %s", (_reason, body) => {
    expect(submit(withRoom(single), body).guest).toMatchObject({
      roomId: null,
      roomOfferStatus: "REJECTED",
      lastRejectedRoomId: "room-1",
      wantsFridayNight: null,
    });
  });

  it("keeps the offer when only one of a couple is coming", () => {
    const { guest } = submit(withRoom(couple), {
      ...accept,
      secondaryAcceptanceStatus: "DECLINED",
      roomDecision: "FULL_WEEKEND",
    });

    expect(guest).toMatchObject({ roomId: "room-1", roomOfferStatus: "ACCEPTED" });
  });
});
