import { emailParagraph, escapeHtml, sendEmail, type SendResult, SITE_URL, wrapEmailHtml } from "@/lib/email";
import { formatNames } from "@/lib/guest-name";
import { hasActiveRoomOffer } from "@/lib/room-offer";
import {
  describeRoomAnswer,
  type InvitationAnswers,
  isAnyoneAttending,
  listAttendance,
  listFood,
} from "@/lib/rsvp-answers";
import { RSVP_DEADLINE_LABEL } from "@/lib/rsvp-deadline";
import { hasNamedSecondGuest } from "@/lib/rsvp-types";

type EmailOptions = {
  /** Whether they had already replied, and are now changing their answers. */
  isUpdate: boolean;
};

type Section = { title: string; lines: string[] };

function listSections(guest: InvitationAnswers): Section[] {
  const toLine = ({ name, answer }: { name: string; answer: string }) => `${name}: ${answer}`;
  const sections = [{ title: "Guests", lines: listAttendance(guest).map(toLine) }];
  if (!isAnyoneAttending(guest)) return sections;

  sections.push({ title: "Food", lines: listFood(guest).map(toLine) });

  const roomAnswer = describeRoomAnswer(guest);
  if (roomAnswer) {
    const room = hasActiveRoomOffer(guest) ? guest.room : null;
    sections.push({
      title: "Accommodation",
      lines: [
        room ? `${room.name}: ${roomAnswer}` : roomAnswer,
        ...(room && guest.roomSharers.length > 0
          ? [`Shared with ${formatNames(guest.roomSharers)}`]
          : []),
      ],
    });
  }
  return sections;
}

function describeReply(isAttending: boolean, isUpdate: boolean) {
  if (!isAttending) {
    return {
      subject: "We're sorry you can't make it",
      intro: "Thank you for letting us know. We're sorry you can't make it, and we'll miss you!",
    };
  }
  return isUpdate
    ? {
        subject: "Your updated RSVP for Daryl & Genesis's wedding",
        intro: "We've updated your RSVP. Here are your latest answers.",
      }
    : {
        subject: "Your RSVP for Daryl & Genesis's wedding",
        intro:
          "Thank you for your RSVP. We can't wait to see you at Logie House! Here's what you told us.",
      };
}

export function buildConfirmationEmail(guest: InvitationAnswers, { isUpdate }: EmailOptions) {
  const { subject, intro } = describeReply(isAnyoneAttending(guest), isUpdate);
  const invited = hasNamedSecondGuest(guest.userType)
    ? [guest.primaryGuestName, guest.secondaryGuestName, guest.tertiaryGuestName]
    : [guest.primaryGuestName];
  const greeting = `Hi ${formatNames(invited.filter((name) => name !== null))},`;
  const sections = listSections(guest);
  const changes = `If anything changes, you can edit your RSVP until ${RSVP_DEADLINE_LABEL}. Your username is ${guest.username}.`;
  const rsvpUrl = `${SITE_URL}/rsvp`;
  const signOff = "Daryl & Genesis";

  const text = [
    greeting,
    intro,
    ...sections.map(({ title, lines }) => [title, ...lines.map((line) => `- ${line}`)].join("\n")),
    `${changes}\n${rsvpUrl}`,
    signOff,
  ].join("\n\n");

  const html = wrapEmailHtml([
    emailParagraph(escapeHtml(greeting)),
    emailParagraph(escapeHtml(intro)),
    ...sections.map(
      ({ title, lines }) =>
        `<h2 style="margin:24px 0 8px;font-size:18px">${title}</h2>` +
        `<ul style="margin:0 0 16px;padding-left:20px">${lines
          .map((line) => `<li>${escapeHtml(line)}</li>`)
          .join("")}</ul>`,
    ),
    emailParagraph(`${escapeHtml(changes)}<br><a href="${rsvpUrl}" style="color:#1a2332">View or edit your RSVP</a>`),
    emailParagraph(escapeHtml(signOff)),
  ]);

  return { subject, text, html };
}

/**
 * Email a household their answers. Does nothing without an API key or an address.
 * Never throws, because the RSVP is already saved by the time this runs.
 */
export async function sendConfirmationEmail(
  guest: InvitationAnswers,
  options: EmailOptions,
): Promise<SendResult> {
  if (!guest.email) return "SKIPPED";

  return sendEmail(
    guest.email,
    buildConfirmationEmail(guest, options),
    `the RSVP confirmation for guest ${guest.id}`,
  );
}
