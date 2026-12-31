import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/admin/rsvps/[id]/send-confirmation/route";

const { isAdmin, findUnique, send } = vi.hoisted(() => ({
  isAdmin: vi.fn(),
  findUnique: vi.fn(),
  send: vi.fn(),
}));
vi.mock("@/lib/admin-auth", () => ({ isAdminAuthenticated: isAdmin }));
vi.mock("@/lib/guest-auth", () => ({ getGuestSession: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { rsvpGuest: { findUnique } } }));
vi.mock("@/lib/rsvp-email", () => ({ sendConfirmationEmail: send }));

const guest = {
  id: "guest-1",
  email: "ada@example.com",
  respondedAt: new Date("2026-12-30"),
  roomId: null,
  roomOfferStatus: "NONE",
  children: [],
};

async function post() {
  const response = await POST(new Request("http://localhost", { method: "POST" }), {
    params: Promise.resolve({ id: guest.id }),
  });
  return response.status;
}

beforeEach(() => {
  isAdmin.mockReset().mockResolvedValue(true);
  findUnique.mockReset().mockResolvedValue(guest);
  send.mockReset().mockResolvedValue("SENT");
});

it("sends a guest their confirmation", async () => {
  expect(await post()).toBe(200);
  expect(send).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ id: guest.id, email: guest.email }),
    { isUpdate: false },
  );
});

it("is only for admins", async () => {
  isAdmin.mockResolvedValue(false);
  expect(await post()).toBe(401);
  expect(findUnique).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
});

it.each([
  ["an unknown guest", null, 404],
  ["a guest who hasn't replied", { ...guest, respondedAt: null }, 409],
  ["a guest without an email", { ...guest, email: null }, 409],
])("sends nothing for %s", async (_label, found, status) => {
  findUnique.mockResolvedValue(found);
  expect(await post()).toBe(status);
  expect(send).not.toHaveBeenCalled();
});

it.each([
  ["SKIPPED", 503],
  ["FAILED", 502],
])("tells the admin when the email is %s", async (result, status) => {
  send.mockResolvedValue(result);
  expect(await post()).toBe(status);
});
