import { describe, expect, it } from "vitest";
import { findRoom } from "@/lib/rooms";
import {
  findFormProblem,
  getFormState,
  initialFormValues,
  previewInvitation,
  reachableStep,
  type RsvpFormValues,
  toSubmission,
} from "@/lib/rsvp-form";
import { resolveSubmission, submissionSchema } from "@/lib/rsvp-submission";
import { hasNamedSecondGuest, type Invitation } from "@/lib/rsvp-types";

const invitation: Invitation = {
  id: "guest-1",
  username: "ada",
  userType: "SINGLE",
  primaryGuestName: "Ada",
  secondaryGuestName: null,
  tertiaryGuestName: null,
  primaryAcceptanceStatus: "PENDING",
  secondaryAcceptanceStatus: null,
  tertiaryAcceptanceStatus: null,
  bringingChildren: null,
  respondedAt: null,
  email: null,
  primaryDietary: [],
  primaryDietaryNotes: null,
  secondaryDietary: [],
  secondaryDietaryNotes: null,
  tertiaryDietary: [],
  tertiaryDietaryNotes: null,
  dietaryAnswered: false,
  roomOfferStatus: "NONE",
  roomId: null,
  wantsFridayNight: null,
  wantsSaturdayNight: null,
  wantsSundayNight: null,
  room: null,
  roomSharers: [],
  children: [],
};

const offered: Invitation = {
  ...invitation,
  roomId: "room-1",
  roomOfferStatus: "OFFERED",
  room: findRoom("room-1"),
};

const noNeeds = { requirements: [], notes: "" };

/** A guest who is coming alone, plus any changes. */
function fill(guest: Invitation, changes: Partial<RsvpFormValues> = {}): RsvpFormValues {
  return {
    ...initialFormValues(guest),
    primaryChoice: "ACCEPTED",
    secondaryChoice: hasNamedSecondGuest(guest.userType) ? "ACCEPTED" : null,
    tertiaryChoice: guest.userType === "THREE_ADULTS" ? "ACCEPTED" : null,
    bringingPlusOne: guest.userType === "SINGLE_WITH_PLUS_ONE" ? false : null,
    bringingChildren: false,
    email: "ada@example.com",
    ...changes,
  };
}

describe("findFormProblem", () => {
  it.each([
    ["", false],
    [" ", false],
    ["-1", false],
    ["2.5", false],
    ["18", false],
    ["0", true],
    ["17", true],
  ])("with a child's age of %j, allows it: %s", (age, allowed) => {
    const values = fill(invitation, {
      bringingChildren: true,
      children: [{ name: "Kit", age, dietary: noNeeds, needsMeal: true }],
    });

    expect(findFormProblem(invitation, values) === null).toBe(allowed);
  });

  it("needs a room answer, and at least one night when choosing nights", () => {
    expect(findFormProblem(offered, fill(offered))?.message).toMatch(/offered room/);
    expect(
      findFormProblem(offered, fill(offered, { roomDecision: "SELECTED_NIGHTS" }))?.message,
    ).toMatch(/one night/);
    expect(
      findFormProblem(offered, fill(offered, { roomDecision: "FULL_WEEKEND" })),
    ).toBeNull();
  });
});

it("warns that declining releases the room", () => {
  expect(getFormState(offered, fill(offered, { primaryChoice: "DECLINED" }))).toMatchObject({
    showRoom: false,
    releasesRoom: true,
  });
});

it("reopens the form with the guest's saved answers", () => {
  const saved: Invitation = {
    ...offered,
    email: "ada@example.com",
    primaryAcceptanceStatus: "ACCEPTED",
    bringingChildren: true,
    children: [{ id: "child-1", name: "Kit", age: 0, dietary: [], dietaryPreferences: null, needsMeal: null }],
    roomOfferStatus: "ACCEPTED",
    wantsFridayNight: true,
    wantsSaturdayNight: false,
    wantsSundayNight: false,
  };

  expect(initialFormValues(saved)).toMatchObject({
    email: "ada@example.com",
    primaryChoice: "ACCEPTED",
    children: [{ name: "Kit", age: "0" }],
    roomDecision: "SELECTED_NIGHTS",
    nights: { friday: true, saturday: false, sunday: false },
  });
});

const couple = { ...offered, userType: "COUPLE" as const, secondaryGuestName: "Bo" };
const trio = {
  ...offered,
  userType: "THREE_ADULTS" as const,
  secondaryGuestName: "Bo",
  tertiaryGuestName: "Cy",
};
const plusOne = { ...offered, userType: "SINGLE_WITH_PLUS_ONE" as const };
const kit = { name: "Kit", age: "3", dietary: noNeeds, needsMeal: false };

it.each<[string, Invitation, Partial<RsvpFormValues>]>([
  ["a single guest", invitation, {}],
  ["a single guest declining", offered, { primaryChoice: "DECLINED" }],
  ["a guest declining without an email", invitation, { primaryChoice: "DECLINED", email: "" }],
  ["a couple", couple, { secondaryChoice: "DECLINED", roomDecision: "FULL_WEEKEND" }],
  ["a couple declining", couple, { primaryChoice: "DECLINED", secondaryChoice: "DECLINED" }],
  [
    "three adults",
    trio,
    {
      roomDecision: "FULL_WEEKEND",
      tertiaryDietary: { requirements: ["VEGAN"], notes: "nuts" },
    },
  ],
  [
    "three adults when only the third is coming",
    trio,
    { primaryChoice: "DECLINED", secondaryChoice: "DECLINED", roomDecision: "FULL_WEEKEND" },
  ],
  [
    "three adults declining",
    trio,
    { primaryChoice: "DECLINED", secondaryChoice: "DECLINED", tertiaryChoice: "DECLINED" },
  ],
  [
    "a plus one with children",
    plusOne,
    {
      bringingPlusOne: true,
      plusOneName: "Sam",
      bringingChildren: true,
      children: [kit],
      roomDecision: "SELECTED_NIGHTS",
      nights: { friday: true, saturday: false, sunday: false },
    },
  ],
  [
    "a guest who declines after listing children",
    plusOne,
    { primaryChoice: "DECLINED", bringingChildren: true, children: [kit] },
  ],
])("sends answers the server accepts for %s", (_case, guest, changes) => {
  const values = fill(guest, changes);

  expect(findFormProblem(guest, values)).toBeNull();
  // Go through JSON, as the real request does.
  const body = JSON.parse(JSON.stringify(toSubmission(guest, values)));
  const saved = resolveSubmission(guest, submissionSchema.parse(body));

  // The review before sending must match what is saved.
  const savedGuest: Record<string, unknown> = saved.guest;
  const preview = previewInvitation(guest, values);
  for (const key of Object.keys(savedGuest)) {
    if (key in preview && !(savedGuest.roomId === null && key.startsWith("wants"))) {
      expect(preview, key).toHaveProperty(key, savedGuest[key]);
    }
  }
  expect(preview.children).toMatchObject(saved.children);
});

describe("a blank form", () => {
  it("starts with nothing chosen", () => {
    expect(initialFormValues(couple)).toMatchObject({
      primaryChoice: null,
      secondaryChoice: null,
      bringingChildren: null,
    });
    // Named by the admin in advance, but the guest hasn't said yes.
    expect(initialFormValues({ ...plusOne, secondaryGuestName: "Sam" })).toMatchObject({
      bringingPlusOne: null,
      plusOneName: "Sam",
    });
  });

  it("doesn't treat unanswered as declining", () => {
    expect(getFormState(couple, initialFormValues(couple))).toMatchObject({
      isAttending: false,
      isDeclining: false,
      releasesRoom: false,
    });
  });

  it("waits for both halves of a couple", () => {
    const state = getFormState(couple, fill(couple, { secondaryChoice: null }));
    expect(state).toMatchObject({ everyoneAnswered: false, isAttending: false });
  });

  it.each<[Invitation, Partial<RsvpFormValues>, RegExp]>([
    [invitation, { primaryChoice: null }, /whether you can come/],
    [couple, { secondaryChoice: null }, /both of you/],
    [trio, { tertiaryChoice: null }, /all three/],
    [plusOne, { bringingPlusOne: null }, /plus one/],
    [invitation, { bringingChildren: null }, /children/],
  ])("asks for each missing answer on the first step", (guest, changes, message) => {
    expect(findFormProblem(guest, fill(guest, changes))).toEqual({
      step: "guests",
      message: expect.stringMatching(message),
    });
  });
});

describe("steps", () => {
  it("skips food and room when nobody is coming", () => {
    const values = fill(offered, { primaryChoice: "DECLINED" });
    expect(getFormState(offered, values).steps).toEqual(["guests", "confirm"]);
  });

  it("includes the room only when one is offered", () => {
    expect(getFormState(invitation, fill(invitation)).steps).toEqual([
      "guests",
      "food",
      "confirm",
    ]);
    expect(getFormState(offered, fill(offered)).steps).toEqual([
      "guests",
      "food",
      "room",
      "confirm",
    ]);
  });

  it("won't jump past unanswered questions", () => {
    expect(reachableStep(offered, initialFormValues(offered), "confirm")).toBe("guests");
    expect(reachableStep(offered, fill(offered), "confirm")).toBe("room");
    expect(reachableStep(offered, fill(offered), "food")).toBe("food");
    const declined = fill(offered, { primaryChoice: "DECLINED" });
    expect(reachableStep(offered, declined, "room")).toBe("confirm");
  });
});

it.each([
  ["3", true],
  ["4", false],
])("asks whether a child aged %s needs a meal: %s", (age, asks) => {
  const values = fill(invitation, {
    bringingChildren: true,
    children: [{ ...kit, age, needsMeal: null }],
  });
  expect(findFormProblem(invitation, values)?.step === "food").toBe(asks);
});

it("needs a valid email, unless nobody is coming", () => {
  const problem = (changes: Partial<RsvpFormValues>) =>
    findFormProblem(invitation, fill(invitation, changes))?.message;

  expect(problem({ email: " " })).toMatch(/give an email/);
  expect(problem({ email: "ada@example" })).toMatch(/valid email/);
  expect(problem({ email: "", primaryChoice: "DECLINED" })).toBeUndefined();
});
