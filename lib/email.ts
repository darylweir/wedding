import { CONTACT_EMAIL } from "@/lib/contact";

const FROM = `Daryl & Genesis <${CONTACT_EMAIL}>`;
const SEND_TIMEOUT_MS = 10_000;

export const SITE_URL = "https://romanweir.wedding";

export function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** Takes HTML, so escape any text first. */
export function emailParagraph(html: string) {
  return `<p style="margin:0 0 16px">${html}</p>`;
}

export function wrapEmailHtml(blocks: string[]) {
  return [
    '<div style="max-width:560px;margin:0 auto;padding:24px;font-family:Georgia,serif;font-size:16px;line-height:1.5;color:#1a2332">',
    ...blocks,
    "</div>",
  ].join("\n");
}

/** Skipped means there was no API key or no address to send to. */
export type SendResult = "SENT" | "SKIPPED" | "FAILED";

/**
 * Send an email through Resend. Does nothing without an API key.
 * Never throws. Failures are logged, using the description to say what was being sent.
 */
export async function sendEmail(
  to: string,
  content: { subject: string; text: string; html: string },
  description: string,
): Promise<SendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return "SKIPPED";

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [to], ...content }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Resend replied ${response.status}: ${await response.text()}`);
    return "SENT";
  } catch (error) {
    console.error(`Could not send ${description}`, error);
    return "FAILED";
  }
}
