import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as forgotPassword } from "@/app/api/rsvp/auth/forgot-password/route";
import { POST as resetPassword } from "@/app/api/rsvp/auth/reset-password/route";
import { createPasswordResetToken, getGuestSession, verifyGuestPassword } from "@/lib/guest-auth";
import { findGuestByResetToken } from "@/lib/password-reset";

const { findUnique, updateMany, limitGuest, cookieStore } = vi.hoisted(() => ({
  findUnique: vi.fn(),
  updateMany: vi.fn(),
  limitGuest: vi.fn(),
  cookieStore: { get: vi.fn(), set: vi.fn() },
}));
vi.mock("next/headers", () => ({ cookies: async () => cookieStore }));
vi.mock("@/lib/db", () => ({ db: { rsvpGuest: { findUnique, updateMany } } }));
vi.mock("@/lib/rate-limit", () => ({
  enforceRateLimit: vi.fn(async () => null),
  enforceRateLimitFor: limitGuest,
}));

const guest = {
  id: "guest-1",
  username: "ada",
  primaryGuestName: "Ada <3",
  email: "ada@example.com",
  passwordHash: "old-hash",
  passwordSetAt: new Date("2026-12-30T10:00:00Z"),
};
const fetchMock = vi.fn<typeof fetch>();

function request(body: object) {
  return new Request("http://localhost", { method: "POST", body: JSON.stringify(body) });
}

beforeEach(() => {
  vi.stubEnv("RSVP_FLOW_ENABLED", "true");
  vi.stubEnv("GUEST_SESSION_SECRET", "test-secret");
  vi.stubEnv("RESEND_API_KEY", "test-key");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset().mockResolvedValue(new Response("{}"));
  findUnique.mockReset().mockResolvedValue(guest);
  updateMany.mockReset().mockResolvedValue({ count: 1 });
  limitGuest.mockReset().mockResolvedValue(null);
  cookieStore.get.mockReset();
  cookieStore.set.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("asking for a link", () => {
  it("emails a working link, without revealing the address", async () => {
    const response = await forgotPassword(request({ username: " ADA " }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "SENT" });
    expect(findUnique.mock.calls[0][0].where).toEqual({ username: "ada" });

    const email = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(email.to).toEqual(["ada@example.com"]);
    expect(email.html).toContain("Hi Ada &lt;3,");
    const link = /https:\/\/romanweir\.wedding\/rsvp\/reset-password\?token=(\S+)/.exec(email.text);
    expect(email.html).toContain(`href="${link?.[0]}"`);
    expect(await findGuestByResetToken(link?.[1] ?? "")).toMatchObject({ id: guest.id });
  });

  it.each([
    ["no email on file", { ...guest, email: null }, 200, { status: "NO_EMAIL" }],
    ["no password", { ...guest, passwordHash: null }, 409, { error: expect.any(String) }],
    ["an unknown username", null, 404, { error: expect.any(String) }],
  ])("sends nothing for %s", async (_label, found, status, body) => {
    findUnique.mockResolvedValue(found);
    const response = await forgotPassword(request({ username: "ada" }));

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual(body);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("limits how many emails one guest gets", async () => {
    limitGuest.mockResolvedValue(new Response(null, { status: 429 }));
    expect((await forgotPassword(request({ username: "ada" }))).status).toBe(429);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks them to contact us when the email can't be sent", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    fetchMock.mockResolvedValue(new Response("bad domain", { status: 403 }));
    const response = await forgotPassword(request({ username: "ada" }));

    expect(response.status).toBe(502);
    expect((await response.json()).error).toContain("hello@romanweir.wedding or text us");
  });
});

describe("using a link", () => {
  const reset = (token: string, password = "new-password") =>
    resetPassword(request({ token, password }));

  it("saves the new password and logs them in", async () => {
    const response = await reset(createPasswordResetToken(guest.id, guest.passwordSetAt));

    expect(response.status).toBe(200);
    const { where, data } = updateMany.mock.calls[0][0];
    expect(where).toEqual({ id: guest.id, passwordHash: "old-hash" });
    expect(await verifyGuestPassword("new-password", data.passwordHash)).toBe(true);

    cookieStore.get.mockReturnValue({ value: cookieStore.set.mock.calls[0][1] });
    expect(await getGuestSession()).toMatchObject({
      guestId: guest.id,
      passwordSetAt: data.passwordSetAt.getTime(),
    });
  });

  it("rejects a link once the password has changed or been cleared", async () => {
    const token = createPasswordResetToken(guest.id, guest.passwordSetAt);
    findUnique.mockResolvedValue({ ...guest, passwordSetAt: new Date() });
    expect((await reset(token)).status).toBe(410);
    findUnique.mockResolvedValue({ ...guest, passwordHash: null, passwordSetAt: null });
    expect((await reset(token)).status).toBe(410);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("lets only one of two simultaneous uses through", async () => {
    updateMany.mockResolvedValue({ count: 0 });
    const token = createPasswordResetToken(guest.id, guest.passwordSetAt);
    expect((await reset(token)).status).toBe(410);
    expect(cookieStore.set).not.toHaveBeenCalled();
  });

  it("rejects expired and altered links", async () => {
    const token = createPasswordResetToken(guest.id, guest.passwordSetAt);
    expect((await reset(`${token}x`)).status).toBe(410);
    vi.useFakeTimers({ now: Date.now() + 61 * 60 * 1000, toFake: ["Date"] });
    expect((await reset(token)).status).toBe(410);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("doesn't accept a session as a link, or a link as a session", async () => {
    const token = createPasswordResetToken(guest.id, guest.passwordSetAt);
    cookieStore.get.mockReturnValue({ value: token });
    expect(await getGuestSession()).toBeNull();

    await reset(token);
    updateMany.mockClear();
    expect((await reset(cookieStore.set.mock.calls[0][1])).status).toBe(410);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("rejects a short password", async () => {
    const token = createPasswordResetToken(guest.id, guest.passwordSetAt);
    expect((await reset(token, "short")).status).toBe(400);
  });
});
