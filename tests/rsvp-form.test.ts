import { describe, expect, it } from "vitest";
import {
  findFormProblem,
  getFormState,
  initialFormValues,
  type RsvpFormValues,
  toSubmission,
} from "@/lib/rsvp-form";
import { resolveSubmission, submissionSchema } from "@/lib/rsvp-submission";
import type { Invitation } from "@/lib/rsvp-types";

const invitation: Invitation = {
  id: "guest-1",
  username: "ada",
  userType: "SINGLE",
  primaryGuestName: "Ada",
  secondaryGuestName: null,
  primaryAcceptanceStatus: "PENDING",
  secondaryAcceptanceStatus: null,
  bringingChildren: null,
  respondedAt: null,
  roomOfferStatus: "NONE",
  roomId: null,
  wantsFridayNight: null,
  wantsSaturdayNight: null,
  wantsSundayNight: null,
  room: null,
  children: [],
};

const offered: Invitation = {
  ...invitation,
  roomId: "room-1",
  roomOfferStatus: "OFFERED",
  room: {
    id: "room-1",
    name: "Tower",
    floor: 1,
    hasEnsuiteBathroom: true,
    bedType: "King",
    allowsCampBedsForChildren: false,
  },
};

function fill(guest: Invitation, changes: Partial<RsvpFormValues> = {}) {
  return { ...initialFormValues(guest), ...changes };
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
      children: [{ name: "Kit", age, dietaryPreferences: "" }],
    });

    expect(findFormProblem(invitation, values) === null).toBe(allowed);
  });

  it("needs a room answer, and at least one night when choosing nights", () => {
    expect(findFormProblem(offered, fill(offered))).toMatch(/offered room/);
    expect(
      findFormProblem(offered, fill(offered, { roomDecision: "SELECTED_NIGHTS" })),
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
    primaryAcceptanceStatus: "ACCEPTED",
    bringingChildren: true,
    children: [{ id: "child-1", name: "Kit", age: 0, dietaryPreferences: null }],
    roomOfferStatus: "ACCEPTED",
    wantsFridayNight: true,
    wantsSaturdayNight: false,
    wantsSundayNight: false,
  };

  expect(initialFormValues(saved)).toMatchObject({
    primaryChoice: "ACCEPTED",
    children: [{ name: "Kit", age: "0" }],
    roomDecision: "SELECTED_NIGHTS",
    nights: { friday: true, saturday: false, sunday: false },
  });
});

const couple = { ...offered, userType: "COUPLE" as const, secondaryGuestName: "Bo" };
const plusOne = { ...offered, userType: "SINGLE_WITH_PLUS_ONE" as const };
const kit = { name: "Kit", age: "3", dietaryPreferences: "" };

it.each<[string, Invitation, Partial<RsvpFormValues>]>([
  ["a single guest", invitation, {}],
  ["a single guest declining", offered, { primaryChoice: "DECLINED" }],
  ["a couple", couple, { secondaryChoice: "DECLINED", roomDecision: "FULL_WEEKEND" }],
  ["a couple declining", couple, { primaryChoice: "DECLINED", secondaryChoice: "DECLINED" }],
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
  expect(() => resolveSubmission(guest, submissionSchema.parse(body))).not.toThrow();
});
