import { z } from "zod";
import { resolveAdminStatuses, type StoredAnswers } from "@/lib/rsvp-status";
import { ACCEPTANCE_STATUSES, hasNamedSecondGuest, RSVP_USER_TYPES } from "@/lib/rsvp-types";
import { newUsernameSchema } from "@/lib/username";

const guestFields = z.object({
  username: newUsernameSchema,
  userType: z.enum(RSVP_USER_TYPES),
  primaryGuestName: z.string().trim().min(1).max(120),
  secondaryGuestName: z.string().trim().max(120).optional().nullable(),
  tertiaryGuestName: z.string().trim().max(120).optional().nullable(),
  roomId: z.string().trim().min(1).optional().nullable(),
  acceptanceStatus: z.enum(ACCEPTANCE_STATUSES),
});

type GuestFields = z.infer<typeof guestFields>;

function checkGuestNames(
  value: Pick<GuestFields, "userType" | "secondaryGuestName" | "tertiaryGuestName">,
  context: z.core.$RefinementCtx,
) {
  if (hasNamedSecondGuest(value.userType) && !value.secondaryGuestName) {
    context.addIssue({
      code: "custom",
      message: "Second guest name is required for this type of RSVP user",
      path: ["secondaryGuestName"],
    });
  }

  if (value.userType === "SINGLE" && value.secondaryGuestName) {
    context.addIssue({
      code: "custom",
      message: "Second guest name is not allowed for single RSVP users",
      path: ["secondaryGuestName"],
    });
  }

  if ((value.userType === "THREE_ADULTS") !== Boolean(value.tertiaryGuestName)) {
    context.addIssue({
      code: "custom",
      message: "A third guest name is required for three adults, and not allowed otherwise",
      path: ["tertiaryGuestName"],
    });
  }
}

export const createGuestSchema = guestFields
  .extend({ acceptanceStatus: guestFields.shape.acceptanceStatus.default("PENDING") })
  .superRefine(checkGuestNames);

export const updateGuestSchema = guestFields
  .extend({ markRoomRejected: z.boolean().default(false) })
  .superRefine(checkGuestNames);

const NO_SECOND_GUEST_DIETARY = { secondaryDietary: [], secondaryDietaryNotes: null };
const NO_THIRD_GUEST_DIETARY = { tertiaryDietary: [], tertiaryDietaryNotes: null };

/** The names, type and statuses to save for an admin create or edit. */
export function resolveGuestDetails(
  input: Omit<GuestFields, "roomId">,
  existing?: StoredAnswers & {
    secondaryGuestName: string | null;
    tertiaryGuestName: string | null;
  },
) {
  const { username, userType, primaryGuestName, acceptanceStatus } = input;
  // An omitted name means "leave it alone"; only an explicit null or "" clears it.
  const requestedName =
    input.secondaryGuestName === undefined
      ? existing?.secondaryGuestName
      : input.secondaryGuestName;
  const secondaryGuestName = userType === "SINGLE" ? null : requestedName || null;
  const tertiaryGuestName =
    userType === "THREE_ADULTS" ? input.tertiaryGuestName || null : null;
  const addsSomeone =
    (secondaryGuestName && !existing?.secondaryGuestName) ||
    (tertiaryGuestName && !existing?.tertiaryGuestName);

  return {
    username,
    userType,
    primaryGuestName,
    secondaryGuestName,
    tertiaryGuestName,
    // Don't leave one person's dietary needs behind for whoever is added next.
    ...(secondaryGuestName ? null : NO_SECOND_GUEST_DIETARY),
    ...(tertiaryGuestName ? null : NO_THIRD_GUEST_DIETARY),
    // Someone the admin has just added hasn't been asked about theirs.
    ...(addsSomeone ? { dietaryAnswered: false } : null),
    ...resolveAdminStatuses({ userType, secondaryGuestName, acceptanceStatus, existing }),
  };
}
