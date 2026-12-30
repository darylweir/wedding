import { z } from "zod";
import { asksAboutMeal, DIETARY_REQUIREMENTS, normalizeDietary } from "@/lib/dietary";
import { resolveRoomReply } from "@/lib/room-offer";
import { deriveAggregateStatus } from "@/lib/rsvp-status";
import {
  type AcceptanceStatus,
  hasNamedSecondGuest,
  type RoomOfferState,
  type RsvpUserType,
} from "@/lib/rsvp-types";
import { RuleError } from "@/lib/rule-error";

const dietarySchema = z.array(z.enum(DIETARY_REQUIREMENTS)).default([]).transform(normalizeDietary);
const dietaryNotesSchema = z.string().trim().max(500).optional().nullable();

export const submissionSchema = z
  .object({
    email: z
      .string()
      .trim()
      .max(254)
      .refine(
        (value) => value === "" || z.email().safeParse(value).success,
        "Please enter a valid email address",
      )
      .optional()
      .nullable(),
    primaryAcceptanceStatus: z.enum(["ACCEPTED", "DECLINED"]),
    primaryDietary: dietarySchema,
    primaryDietaryNotes: dietaryNotesSchema,
    secondaryDietary: dietarySchema,
    secondaryDietaryNotes: dietaryNotesSchema,
    tertiaryDietary: dietarySchema,
    tertiaryDietaryNotes: dietaryNotesSchema,
    bringingPlusOne: z.boolean().optional(),
    secondaryGuestName: z.string().trim().max(120).optional().nullable(),
    secondaryAcceptanceStatus: z.enum(["ACCEPTED", "DECLINED"]).optional().nullable(),
    tertiaryAcceptanceStatus: z.enum(["ACCEPTED", "DECLINED"]).optional().nullable(),
    bringingChildren: z.boolean().optional(),
    children: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(120),
          age: z.number().int().min(0).max(17),
          dietary: dietarySchema,
          dietaryPreferences: dietaryNotesSchema,
          needsMeal: z.boolean().optional().nullable(),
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
  tertiaryGuestName: string | null;
};

type OtherGuest = { name: string; status: AcceptanceStatus };

function resolveSecondGuest(
  household: InvitedHousehold,
  submission: RsvpSubmission,
): OtherGuest | null {
  const submittedName = submission.secondaryGuestName || null;

  if (hasNamedSecondGuest(household.userType)) {
    // The invited partner can't be swapped for someone else.
    const name = household.secondaryGuestName?.trim() || submittedName;
    if (!name) throw new RuleError("This invitation is missing the second guest's name");
    if (!submission.secondaryAcceptanceStatus) {
      throw new RuleError("Please choose attendance for everyone invited");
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

function resolveThirdGuest(
  household: InvitedHousehold,
  submission: RsvpSubmission,
): OtherGuest | null {
  if (household.userType !== "THREE_ADULTS") return null;

  const name = household.tertiaryGuestName?.trim();
  if (!name) throw new RuleError("This invitation is missing the third guest's name");
  if (!submission.tertiaryAcceptanceStatus) {
    throw new RuleError("Please choose attendance for everyone invited");
  }
  return { name, status: submission.tertiaryAcceptanceStatus };
}

function resolveChild(child: RsvpSubmission["children"][number]) {
  const needsMeal = asksAboutMeal(child.age) ? child.needsMeal : true;
  if (needsMeal === undefined || needsMeal === null) {
    throw new RuleError(`Please tell us whether ${child.name} needs a meal`);
  }

  return {
    name: child.name,
    age: child.age,
    needsMeal,
    dietary: needsMeal ? child.dietary : [],
    dietaryPreferences: (needsMeal && child.dietaryPreferences) || null,
  };
}

/**
 * Turn a guest's answers into the changes to save.
 * Throws a RuleError when the answers don't fit the invitation.
 */
export function resolveSubmission(household: InvitedHousehold, submission: RsvpSubmission) {
  const primaryStatus = submission.primaryAcceptanceStatus;
  const secondGuest = resolveSecondGuest(household, submission);
  const thirdGuest = resolveThirdGuest(household, submission);
  const acceptanceStatus = deriveAggregateStatus([
    primaryStatus,
    ...(secondGuest ? [secondGuest.status] : []),
    ...(thirdGuest ? [thirdGuest.status] : []),
  ]);
  const isAttending = acceptanceStatus === "ACCEPTED";

  if (isAttending && !submission.email) {
    throw new RuleError("Please give an email address so we can contact you");
  }
  if (isAttending && submission.bringingChildren === undefined) {
    throw new RuleError("Please answer the children question first");
  }
  if (submission.bringingChildren && submission.children.length === 0) {
    throw new RuleError("Please add children details before finalizing");
  }
  if (!isAttending && submission.children.length > 0) {
    throw new RuleError("Children details are only needed when someone is attending");
  }

  const primaryIsComing = primaryStatus === "ACCEPTED";
  const secondIsComing = secondGuest?.status === "ACCEPTED";
  const thirdIsComing = thirdGuest?.status === "ACCEPTED";
  const bringingChildren = isAttending ? Boolean(submission.bringingChildren) : null;

  return {
    guest: {
      acceptanceStatus,
      primaryAcceptanceStatus: primaryStatus,
      secondaryGuestName: secondGuest?.name ?? null,
      secondaryAcceptanceStatus: secondGuest?.status ?? null,
      tertiaryGuestName: thirdGuest?.name ?? null,
      tertiaryAcceptanceStatus: thirdGuest?.status ?? null,
      bringingChildren,
      email: submission.email || null,
      primaryDietary: primaryIsComing ? submission.primaryDietary : [],
      primaryDietaryNotes: (primaryIsComing && submission.primaryDietaryNotes) || null,
      secondaryDietary: secondIsComing ? submission.secondaryDietary : [],
      secondaryDietaryNotes: (secondIsComing && submission.secondaryDietaryNotes) || null,
      tertiaryDietary: thirdIsComing ? submission.tertiaryDietary : [],
      tertiaryDietaryNotes: (thirdIsComing && submission.tertiaryDietaryNotes) || null,
      dietaryAnswered: isAttending,
      ...resolveRoomReply(household, {
        isAttending,
        roomDecision: submission.roomDecision,
        nights: submission.nights,
      }),
    },
    children: bringingChildren ? submission.children.map(resolveChild) : [],
  };
}
