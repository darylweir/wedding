import { db } from "@/lib/db";
import { emailParagraph, escapeHtml, sendEmail, SITE_URL, wrapEmailHtml } from "@/lib/email";
import { createPasswordResetToken, readPasswordResetToken } from "@/lib/guest-auth";

export const RESET_LINK_INVALID_MESSAGE =
  "This reset link has expired or has already been used. Please ask for a new one.";

type ResetEmailGuest = {
  id: string;
  username: string;
  primaryGuestName: string;
  email: string;
  passwordSetAt: Date | null;
};

/** Email a guest a link to choose a new password. */
export function sendPasswordResetEmail(guest: ResetEmailGuest) {
  const token = createPasswordResetToken(guest.id, guest.passwordSetAt);
  const resetUrl = `${SITE_URL}/rsvp/reset-password?token=${token}`;

  const greeting = `Hi ${guest.primaryGuestName},`;
  const intro = `Someone asked to reset the RSVP password for the username ${guest.username}. You can choose a new password with this link, which works for one hour.`;
  const ignore = "If this wasn't you, you can ignore this email and your password will stay the same.";
  const signOff = "Daryl & Genesis";

  return sendEmail(
    guest.email,
    {
      subject: "Reset your RSVP password for Daryl & Genesis's wedding",
      text: [greeting, `${intro}\n${resetUrl}`, ignore, signOff].join("\n\n"),
      html: wrapEmailHtml([
        emailParagraph(escapeHtml(greeting)),
        emailParagraph(
          `${escapeHtml(intro)}<br><a href="${resetUrl}" style="color:#1a2332">Choose a new password</a>`,
        ),
        emailParagraph(escapeHtml(ignore)),
        emailParagraph(escapeHtml(signOff)),
      ]),
    },
    `the password reset link for guest ${guest.id}`,
  );
}

/** Find who a reset link is for, or null if it's invalid, expired or already used. */
export async function findGuestByResetToken(token: string) {
  const payload = readPasswordResetToken(token);
  if (!payload) return null;

  const guest = await db.rsvpGuest.findUnique({
    where: { id: payload.guestId },
    select: { id: true, username: true, passwordHash: true, passwordSetAt: true },
  });

  if (!guest?.passwordHash || (guest.passwordSetAt?.getTime() ?? 0) !== payload.passwordSetAt) {
    return null;
  }
  return guest;
}
