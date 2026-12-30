import { expect, it } from "vitest";
import { findRoom, ROOMS } from "@/lib/rooms";

it("lists every guest bedroom once, each with its own photo", () => {
  expect(ROOMS).toHaveLength(17);
  expect(new Set(ROOMS.map((room) => room.id)).size).toBe(ROOMS.length);
  expect(new Set(ROOMS.map((room) => room.name)).size).toBe(ROOMS.length);

  const photos = ROOMS.flatMap((room) => room.photos);
  expect(new Set(photos.map(({ src }) => src)).size).toBe(photos.length);
  for (const room of ROOMS) expect(room.photos.length).toBeGreaterThan(0);
});

it("lets several RSVPs share only the rooms meant for it", () => {
  const shared = ROOMS.filter((room) => room.assignmentLimit !== 1);
  expect(Object.fromEntries(shared.map((room) => [room.id, room.assignmentLimit]))).toEqual({
    "room-18": 2,
    "room-3": 2,
    "room-7": 4,
  });
});

it("finds a room by ID", () => {
  expect(findRoom("room-7")?.beds).toMatch(/bunk/);
  expect(findRoom("room-13")).toBeNull();
  expect(findRoom(null)).toBeNull();
});
