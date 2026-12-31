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

// Replies come back to this address, so it needs to forward to a real inbox.
const FROM = "Daryl & Genesis <hello@romanweir.wedding>";
const SITE_URL = "https://romanweir.wedding";
const SEND_TIMEOUT_MS = 10_000;

type EmailOptions = {
  /** Whether they had already replied, and are now changing their answers. */
  isUpdate: boolean;
};

type Section = { title: string; lines: string[] };

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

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

  const paragraph = (content: string) => `<p style="margin:0 0 16px">${content}</p>`;
  const html = [
    '<div style="max-width:560px;margin:0 auto;padding:24px;font-family:Georgia,serif;font-size:16px;line-height:1.5;color:#1a2332">',
    paragraph(escapeHtml(greeting)),
    paragraph(escapeHtml(intro)),
    ...sections.map(
      ({ title, lines }) =>
        `<h2 style="margin:24px 0 8px;font-size:18px">${title}</h2>` +
        `<ul style="margin:0 0 16px;padding-left:20px">${lines
          .map((line) => `<li>${escapeHtml(line)}</li>`)
          .join("")}</ul>`,
    ),
    paragraph(`${escapeHtml(changes)}<br><a href="${rsvpUrl}" style="color:#1a2332">View or edit your RSVP</a>`),
    paragraph(escapeHtml(signOff)),
    "</div>",
  ].join("\n");

  return { subject, text, html };
}

/** Skipped means there was no API key or no address to send to. */
export type SendResult = "SENT" | "SKIPPED" | "FAILED";

/**
 * Email a household their answers through Resend. Does nothing without an API key or an address.
 * Never throws, because the RSVP is already saved by the time this runs. Failures are logged.
 */
export async function sendConfirmationEmail(
  guest: InvitationAnswers,
  options: EmailOptions,
): Promise<SendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !guest.email) return "SKIPPED";

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: FROM,
        to: [guest.email],
        ...buildConfirmationEmail(guest, options),
      }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Resend replied ${response.status}: ${await response.text()}`);
    return "SENT";
  } catch (error) {
    console.error(`Could not send the RSVP confirmation for guest ${guest.id}`, error);
    return "FAILED";
  }
}
