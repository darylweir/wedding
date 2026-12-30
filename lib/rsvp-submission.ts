import { z } from "zod";
import { resolveRoomReply } from "@/lib/room-offer";
import { deriveAggregateStatus } from "@/lib/rsvp-status";
import type { AcceptanceStatus, RoomOfferState, RsvpUserType } from "@/lib/rsvp-types";
import { RuleError } from "@/lib/rule-error";

export const submissionSchema = z
  .object({
    primaryAcceptanceStatus: z.enum(["ACCEPTED", "DECLINED"]),
    bringingPlusOne: z.boolean().optional(),
    secondaryGuestName: z.string().trim().max(120).optional().nullable(),
    secondaryAcceptanceStatus: z.enum(["ACCEPTED", "DECLINED"]).optional().nullable(),
    bringingChildren: z.boolean().optional(),
    children: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(120),
          age: z.number().int().min(0).max(17),
          dietaryPreferences: z.string().trim().max(300).optional().nullable(),
        }),
      )
      .default([]),
    roomDecision: z.enum(["FULL_WEEKEND", "SELECTED_NIGHTS", "DECLINED"]).optional(),
    nights: z
      .object({
        friday: z.boolean(),
        saturday: z.boolean(),
        sunday: z.boolean(),
      })
      .optional(),
  })
  .superRefine(({ roomDecision, nights }, context) => {
    if (roomDecision !== "SELECTED_NIGHTS") return;

    if (!nights) {
      context.addIssue({
        code: "custom",
        message: "Please choose which nights you want the room",
        path: ["nights"],
      });
    } else if (!nights.friday && !nights.saturday && !nights.sunday) {
      context.addIssue({
        code: "custom",
        message: "Please select at least one night",
        path: ["nights"],
      });
    }
  });

export type RsvpSubmission = z.output<typeof submissionSchema>;
/** The JSON body the RSVP form sends. */
export type RsvpSubmissionBody = z.input<typeof submissionSchema>;

type InvitedHousehold = RoomOfferState & {
  userType: RsvpUserType;
  secondaryGuestName: string | null;
};

type SecondGuest = { name: string; status: AcceptanceStatus };

function resolveSecondGuest(
  household: InvitedHousehold,
  submission: RsvpSubmission,
): SecondGuest | null {
  const submittedName = submission.secondaryGuestName || null;

  if (household.userType === "COUPLE") {
    // The invited partner can't be swapped for someone else.
    const name = household.secondaryGuestName?.trim() || submittedName;
    if (!name) throw new RuleError("Second guest name is required for couple invitations");
    if (!submission.secondaryAcceptanceStatus) {
      throw new RuleError("Please choose attendance for both invited guests");
    }
    return { name, status: submission.secondaryAcceptanceStatus };
  }

  if (household.userType === "SINGLE_WITH_PLUS_ONE") {
    if (submission.bringingPlusOne === undefined) {
      throw new RuleError("Please confirm whether you are bringing a plus one");
    }
    if (!submission.bringingPlusOne) return null;
    if (submission.primaryAcceptanceStatus === "DECLINED") {
      throw new RuleError("You can only bring a plus one if the primary guest accepts");
    }
    if (!submittedName) throw new RuleError("Please provide the name of your plus one");
    return { name: submittedName, status: "ACCEPTED" };
  }

  return null;
}

/**
 * Turn a guest's answers into the changes to save.
 * Throws a RuleError when the answers don't fit the invitation.
 */
export function resolveSubmission(household: InvitedHousehold, submission: RsvpSubmission) {
  const primaryStatus = submission.primaryAcceptanceStatus;
  const secondGuest = resolveSecondGuest(household, submission);
  const acceptanceStatus = deriveAggregateStatus(
    secondGuest ? [primaryStatus, secondGuest.status] : [primaryStatus],
  );
  const isAttending = acceptanceStatus === "ACCEPTED";

  if (isAttending && submission.bringingChildren === undefined) {
    throw new RuleError("Please answer the children question first");
  }
  if (submission.bringingChildren && submission.children.length === 0) {
    throw new RuleError("Please add children details before finalizing");
  }
  if (!isAttending && submission.children.length > 0) {
    throw new RuleError("Children details are only needed when someone is attending");
  }

  const bringingChildren = isAttending ? Boolean(submission.bringingChildren) : null;

  return {
    guest: {
      acceptanceStatus,
      primaryAcceptanceStatus: primaryStatus,
      secondaryGuestName: secondGuest?.name ?? null,
      secondaryAcceptanceStatus: secondGuest?.status ?? null,
      bringingChildren,
      ...resolveRoomReply(household, {
        isAttending,
        roomDecision: submission.roomDecision,
        nights: submission.nights,
      }),
    },
    children: bringingChildren
      ? submission.children.map(({ name, age, dietaryPreferences }) => ({
          name,
          age,
          dietaryPreferences: dietaryPreferences || null,
        }))
      : [],
  };
}
