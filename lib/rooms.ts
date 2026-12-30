import type { StaticImageData } from "next/image";
import coldStore from "@/public/images/rooms/cold-store.jpg";
import gameStore from "@/public/images/rooms/game-store.jpg";
import room1 from "@/public/images/rooms/room-1.jpg";
import room2 from "@/public/images/rooms/room-2.jpg";
import room3 from "@/public/images/rooms/room-3.jpg";
import room4 from "@/public/images/rooms/room-4.jpg";
import room5 from "@/public/images/rooms/room-5.jpg";
import room6 from "@/public/images/rooms/room-6.jpg";
import room7 from "@/public/images/rooms/room-7.jpg";
import room8 from "@/public/images/rooms/room-8.jpg";
import room9 from "@/public/images/rooms/room-9.jpg";
import room10 from "@/public/images/rooms/room-10.jpg";
import room11 from "@/public/images/rooms/room-11.jpg";
import room12 from "@/public/images/rooms/room-12.jpg";
import room14 from "@/public/images/rooms/room-14.jpg";
import room15 from "@/public/images/rooms/room-15.jpg";
import room18 from "@/public/images/rooms/room-18.jpg";

export type RoomPhoto = { src: StaticImageData; alt: string };

export type Room = {
  /** Saved on guests in the database, so never change or remove one that's in use. */
  id: string;
  name: string;
  /** 0 is the ground floor. */
  floor: number;
  beds: string;
  bathroom: string;
  /** Camp beds and cots that fit, or null for none. The house has five of each in total. */
  extraBeds: string | null;
  /** How many RSVPs can be given this room. */
  assignmentLimit: number;
  /** The first is used wherever there's only space for one. */
  photos: [RoomPhoto, ...RoomPhoto[]];
};

/**
 * The bedrooms for guests at Logie, in display order, from the venue's "Rooms & Floorplans" PDF
 * (December 2026). The Master Suite is left out because the couple are staying there.
 * To add a photo, put it in public/images/rooms and add it to the room's `photos`.
 */
export const ROOMS: readonly Room[] = [
  {
    id: "game-store",
    name: "Game Store",
    floor: 0,
    beds: "King-size double, plus an optional double sofa bed",
    bathroom: "En suite wet room",
    extraBeds: "Up to two cots, or one if the sofa bed is made up",
    assignmentLimit: 1,
    photos: [
      {
        src: gameStore,
        alt: "A white metal-framed double bed in a room with shelved white walls and a tapestry",
      },
    ],
  },
  {
    id: "cold-store",
    name: "Cold Store",
    floor: 0,
    beds: "King-size double",
    bathroom: "En suite wet room",
    extraBeds: "One camp bed, one cot or one of each",
    assignmentLimit: 1,
    photos: [
      {
        src: coldStore,
        alt: "A double bed, armchairs and a small kitchen area by the window",
      },
    ],
  },
  {
    id: "room-18",
    name: "Room 18: Laird & Lady Buchan (Snug)",
    floor: 0,
    beds: "King-size Murphy bed that folds into the wall, plus a double sofa bed",
    bathroom: "Ground-floor tower toilet and wet room",
    extraBeds: "One camp bed or up to two cots",
    assignmentLimit: 2,
    photos: [
      {
        src: room18,
        alt: "The Snug's sitting area, with leather sofas around a stone fireplace",
      },
    ],
  },
  {
    id: "room-1",
    name: "Room 1: Bishop William Elphinstone",
    floor: 1,
    beds: "Double bed",
    bathroom: "En suite shower room",
    extraBeds: "Up to two camp beds or cots in total",
    assignmentLimit: 1,
    photos: [
      {
        src: room1,
        alt: "A double bed under a sloping ceiling with a skylight and dark floral wallpaper",
      },
    ],
  },
  {
    id: "room-2",
    name: "Room 2: Earl & Countess of Mar",
    floor: 1,
    beds: "King-size double",
    bathroom: "En suite with bath",
    extraBeds: "Up to two camp beds or cots in total",
    assignmentLimit: 1,
    photos: [
      {
        src: room2,
        alt: "A double bed against red floral wallpaper in a room with a wooden floor",
      },
    ],
  },
  {
    id: "room-3",
    name: "Room 3: Earl & Countess of Grouch",
    floor: 1,
    beds: "Twin single beds",
    bathroom: "En suite shower room",
    extraBeds: "One camp bed or one cot",
    assignmentLimit: 2,
    photos: [{ src: room3, alt: "Two single beds with tartan throws and a writing bureau" }],
  },
  {
    id: "room-4",
    name: "Room 4: Earl & Countess of Garioch",
    floor: 1,
    beds: "King-size double",
    bathroom: "Shared with Room 5",
    extraBeds: "One camp bed, one cot or one of each",
    assignmentLimit: 1,
    photos: [{ src: room4, alt: "A double bed against a green wall beside a sunny window" }],
  },
  {
    id: "room-5",
    name: "Room 5: Lord & Lady of Annadale",
    floor: 1,
    beds: "King-size double",
    bathroom: "Shared with Room 4",
    extraBeds: null,
    assignmentLimit: 1,
    photos: [
      {
        src: room5,
        alt: "A double bed against a green wall, with a window and a chest of drawers",
      },
    ],
  },
  {
    id: "room-6",
    name: "Room 6: King Robert I",
    floor: 1,
    beds: "King-size double",
    bathroom: "First-floor tower wet room",
    extraBeds: "Up to three camp beds or cots in total, including at most two camp beds",
    assignmentLimit: 1,
    photos: [
      {
        src: room6,
        alt: "A double bed and a mirrored wardrobe in a large room with a wooden floor",
      },
    ],
  },
  {
    id: "room-8",
    name: "Room 8: Chancellor of Scotland",
    floor: 1,
    beds: "Double round bed",
    bathroom: "En suite shower room",
    extraBeds: "Up to three camp beds or cots in total",
    assignmentLimit: 1,
    photos: [{ src: room8, alt: "A round bed in front of a bay window" }],
  },
  {
    id: "room-9",
    name: "Room 9: Sir & Lady James Elphinstone",
    floor: 1,
    beds: "Small double",
    bathroom: "En suite shower room",
    extraBeds: null,
    assignmentLimit: 1,
    photos: [{ src: room9, alt: "A double bed with a red tartan throw" }],
  },
  {
    id: "room-10",
    name: "Room 10: Sheriff of Aberdeenshire",
    floor: 1,
    beds: "Double bed",
    bathroom: "En suite shower room",
    extraBeds: null,
    assignmentLimit: 1,
    photos: [{ src: room10, alt: "A double bed with a pale blue throw beneath a starfish print" }],
  },
  {
    id: "room-11",
    name: "Room 11: Colonel Milne",
    floor: 1,
    beds: "Twin single beds",
    bathroom: "En suite shower room",
    extraBeds: null,
    assignmentLimit: 1,
    photos: [{ src: room11, alt: "Two single beds and a dressing table by the window" }],
  },
  {
    id: "room-12",
    name: "Room 12: Sir & Lady Dalrymple Horn",
    floor: 1,
    beds: "King-size double",
    bathroom: "En suite shower room",
    extraBeds: "Up to three camp beds or cots in total",
    assignmentLimit: 1,
    photos: [
      {
        src: room12,
        alt: "A double bed with red floral cushions in a bright room with a polished wooden floor",
      },
    ],
  },
  {
    id: "room-7",
    name: "Room 7: Bishop of Aberdeen",
    floor: 2,
    beds: "Four bunk beds (sleeps 8)",
    bathroom: "En suite shower room",
    extraBeds: null,
    assignmentLimit: 4,
    photos: [
      {
        src: room7,
        alt: "Wooden bunk beds along one side of a long room with a television",
      },
    ],
  },
  {
    id: "room-14",
    name: "Room 14: Baronet & Baroness of Britain",
    floor: 2,
    beds: "King-size double or twin beds",
    bathroom: "En suite shower room",
    extraBeds: "Up to two camp beds or cots in total",
    assignmentLimit: 1,
    photos: [{ src: room14, alt: "A double bed beside a tartan wall under a skylight" }],
  },
  {
    id: "room-15",
    name: "Room 15: Baronet & Baroness of Nova Scotia",
    floor: 2,
    beds: "King-size double or twin beds, plus an optional small sofa bed",
    bathroom: "En suite shower room",
    extraBeds: "Up to two camp beds or cots in total",
    assignmentLimit: 1,
    photos: [{ src: room15, alt: "A double bed and a black sofa bed under a sloping ceiling" }],
  },
];

export function findRoom(id: string | null) {
  return ROOMS.find((room) => room.id === id) ?? null;
}

const FLOOR_LABELS = ["Ground floor", "First floor", "Second floor"];

export function floorLabel(floor: number) {
  return FLOOR_LABELS[floor] ?? `Floor ${floor}`;
}
