-- Room details now live in lib/rooms.ts. Guests keep a room ID, which becomes the ID used there.
--
-- If this stops because a room in use isn't recognised, nothing has changed. Rename that room in
-- the "Room" table, run `prisma migrate resolve --rolled-back 20261231090000_move_rooms_into_code`,
-- then deploy again.

CREATE TEMP TABLE "_RoomIds" ("name" TEXT PRIMARY KEY, "newId" TEXT NOT NULL);

INSERT INTO "_RoomIds" ("name", "newId") VALUES
  ('game store', 'game-store'),
  ('cold store', 'cold-store'),
  ('room 18', 'room-18'),
  ('bedroom 18', 'room-18'),
  ('laird & lady buchan', 'room-18'),
  ('snug', 'room-18'),
  ('the snug', 'room-18'),
  ('guest wing snug', 'room-18'),
  ('room 1', 'room-1'),
  ('bedroom 1', 'room-1'),
  ('bishop william elphinstone', 'room-1'),
  ('room 2', 'room-2'),
  ('bedroom 2', 'room-2'),
  ('earl & countess of mar', 'room-2'),
  ('room 3', 'room-3'),
  ('bedroom 3', 'room-3'),
  ('earl & countess of grouch', 'room-3'),
  ('room 4', 'room-4'),
  ('bedroom 4', 'room-4'),
  ('earl & countess of garioch', 'room-4'),
  ('room 5', 'room-5'),
  ('bedroom 5', 'room-5'),
  ('lord & lady of annadale', 'room-5'),
  ('room 6', 'room-6'),
  ('bedroom 6', 'room-6'),
  ('king robert i', 'room-6'),
  ('room 8', 'room-8'),
  ('bedroom 8', 'room-8'),
  ('chancellor of scotland', 'room-8'),
  ('room 9', 'room-9'),
  ('bedroom 9', 'room-9'),
  ('sir & lady james elphinstone', 'room-9'),
  ('room 10', 'room-10'),
  ('bedroom 10', 'room-10'),
  ('sheriff of aberdeenshire', 'room-10'),
  ('room 11', 'room-11'),
  ('bedroom 11', 'room-11'),
  ('colonel milne', 'room-11'),
  ('room 12', 'room-12'),
  ('bedroom 12', 'room-12'),
  ('sir & lady dalrymple horn', 'room-12'),
  ('room 7', 'room-7'),
  ('bedroom 7', 'room-7'),
  ('bishop of aberdeen', 'room-7'),
  ('room 14', 'room-14'),
  ('bedroom 14', 'room-14'),
  ('baronet & baroness of britain', 'room-14'),
  ('room 15', 'room-15'),
  ('bedroom 15', 'room-15'),
  ('baronet & baroness of nova scotia', 'room-15');

DO $$
DECLARE
  unknown TEXT;
BEGIN
  SELECT string_agg(r."name", ', ') INTO unknown
  FROM "Room" r
  WHERE NOT EXISTS (SELECT 1 FROM "_RoomIds" m WHERE m."name" = lower(trim(r."name")))
    AND EXISTS (
      SELECT 1 FROM "RsvpGuest" g WHERE r."id" IN (g."roomId", g."lastRejectedRoomId")
    );

  IF unknown IS NOT NULL THEN
    RAISE EXCEPTION 'Rooms in use that are not in lib/rooms.ts: %', unknown;
  END IF;
END $$;

-- DropForeignKey
ALTER TABLE "RsvpGuest" DROP CONSTRAINT "RsvpGuest_roomId_fkey";

-- DropForeignKey
ALTER TABLE "RsvpGuest" DROP CONSTRAINT "RsvpGuest_lastRejectedRoomId_fkey";

UPDATE "RsvpGuest" g SET "roomId" = m."newId"
FROM "Room" r JOIN "_RoomIds" m ON m."name" = lower(trim(r."name"))
WHERE g."roomId" = r."id";

UPDATE "RsvpGuest" g SET "lastRejectedRoomId" = m."newId"
FROM "Room" r JOIN "_RoomIds" m ON m."name" = lower(trim(r."name"))
WHERE g."lastRejectedRoomId" = r."id";

-- DropTable
DROP TABLE "Room";

DROP TABLE "_RoomIds";
