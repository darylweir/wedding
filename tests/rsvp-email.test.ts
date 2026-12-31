import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { findRoom } from "@/lib/rooms";
import type { InvitationAnswers } from "@/lib/rsvp-answers";
import { buildConfirmationEmail, sendConfirmationEmail } from "@/lib/rsvp-email";

const single: InvitationAnswers = {
  id: "guest-1",
  username: "ada",
  userType: "SINGLE",
  primaryGuestName: "Ada",
  primaryAcceptanceStatus: "ACCEPTED",
  primaryDietary: ["VEGAN"],
  primaryDietaryNotes: "no nuts",
  secondaryGuestName: null,
  secondaryAcceptanceStatus: null,
  secondaryDietary: [],
  secondaryDietaryNotes: null,
  tertiaryGuestName: null,
  tertiaryAcceptanceStatus: null,
  tertiaryDietary: [],
  tertiaryDietaryNotes: null,
  dietaryAnswered: true,
  bringingChildren: false,
  children: [],
  email: "ada@example.com",
  roomId: null,
  roomOfferStatus: "NONE",
  room: null,
  roomSharers: [],
  wantsFridayNight: null,
  wantsSaturdayNight: null,
  wantsSundayNight: null,
};
const family: InvitationAnswers = {
  ...single,
  userType: "COUPLE",
  secondaryGuestName: "Bo",
  secondaryAcceptanceStatus: "DECLINED",
  bringingChildren: true,
  children: [
    { id: "child-1", name: "Cy", age: 2, dietary: [], dietaryPreferences: null, needsMeal: false },
  ],
  roomId: "room-7",
  room: findRoom("room-7"),
  roomOfferStatus: "ACCEPTED",
  roomSharers: ["Di", "Ed"],
  wantsFridayNight: true,
  wantsSaturdayNight: true,
  wantsSundayNight: false,
};
const declined: InvitationAnswers = {
  ...single,
  primaryAcceptanceStatus: "DECLINED",
  roomOfferStatus: "REJECTED",
};

describe("the confirmation email", () => {
  it("lists a household's answers", () => {
    const { text } = buildConfirmationEmail(family, { isUpdate: false });

    expect(text).toContain("Hi Ada and Bo,");
    expect(text).toContain("- Ada: Happily accepts\n- Bo: Regretfully declines\n- Cy: Child, age 2");
    expect(text).toContain("Food\n- Ada: Vegan, no nuts\n- Cy: No meal needed");
    expect(text).toContain(
      `Accommodation\n- ${family.room?.name}: Friday night, Saturday night\n- Shared with Di and Ed`,
    );
    expect(text).toContain("https://romanweir.wedding/rsvp");
  });

  it("leaves out accommodation without a room offer", () => {
    expect(buildConfirmationEmail(single, { isUpdate: false }).text).not.toContain("Accommodation");
  });

  it("says when the answers are an update", () => {
    expect(buildConfirmationEmail(single, { isUpdate: false }).subject).not.toMatch(/updated/);
    expect(buildConfirmationEmail(single, { isUpdate: true }).subject).toMatch(/updated/);
  });

  it("keeps it short when nobody is coming", () => {
    const { subject, text } = buildConfirmationEmail(declined, { isUpdate: true });

    expect(subject).toMatch(/sorry/);
    expect(text).not.toContain("Food");
    expect(text).not.toContain("Accommodation");
  });

  it("escapes what guests typed", () => {
    const guest = { ...single, primaryDietaryNotes: '<a href="x">nuts & seeds</a>' };
    const { html } = buildConfirmationEmail(guest, { isUpdate: false });

    expect(html).toContain("&lt;a href=&quot;x&quot;&gt;nuts &amp; seeds&lt;/a&gt;");
  });
});

describe("sending", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset().mockResolvedValue(new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("RESEND_API_KEY", "test-key");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("sends to the address on the RSVP", async () => {
    expect(await sendConfirmationEmail(single, { isUpdate: false })).toBe("SENT");

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init?.headers).toMatchObject({ Authorization: "Bearer test-key" });
    expect(JSON.parse(String(init?.body))).toMatchObject({
      from: "Daryl & Genesis <hello@romanweir.wedding>",
      to: ["ada@example.com"],
    });
  });

  it("does nothing without an API key or an address", async () => {
    const noAddress = { ...declined, email: null };
    expect(await sendConfirmationEmail(noAddress, { isUpdate: false })).toBe("SKIPPED");
    vi.stubEnv("RESEND_API_KEY", "");
    expect(await sendConfirmationEmail(single, { isUpdate: false })).toBe("SKIPPED");

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("logs failures instead of throwing", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    fetchMock.mockResolvedValueOnce(new Response("bad domain", { status: 403 }));
    expect(await sendConfirmationEmail(single, { isUpdate: false })).toBe("FAILED");
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    expect(await sendConfirmationEmail(single, { isUpdate: false })).toBe("FAILED");

    expect(log).toHaveBeenCalledTimes(2);
  });
});
