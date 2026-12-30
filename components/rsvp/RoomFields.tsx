import Image from "next/image";
import type { NightChoices, RoomDecision } from "@/lib/room-offer";
import { formatNames } from "@/lib/guest-name";
import { floorLabel, type Room } from "@/lib/rooms";

const DECISIONS: Array<{ value: RoomDecision; label: string }> = [
  {
    value: "FULL_WEEKEND",
    label: "I want the room for the whole weekend (Friday to Monday)",
  },
  { value: "SELECTED_NIGHTS", label: "I want the room but only for certain nights" },
  { value: "DECLINED", label: "I don't want the room" },
];

const NIGHTS: Array<{ value: keyof NightChoices; label: string }> = [
  { value: "friday", label: "Friday night" },
  { value: "saturday", label: "Saturday night" },
  { value: "sunday", label: "Sunday night" },
];

type RoomFieldsProps = {
  room: Room;
  /** Names of anyone else who has been offered the room. */
  sharers: string[];
  decision: RoomDecision | null;
  nights: NightChoices;
  onDecisionChange: (decision: RoomDecision) => void;
  onNightsChange: (nights: NightChoices) => void;
};

export default function RoomFields({
  room,
  sharers,
  decision,
  nights,
  onDecisionChange,
  onNightsChange,
}: RoomFieldsProps) {
  return (
    <>
      <p className="text-white/85">
        We&apos;ve reserved a room for you at the house. Please let us know if you&apos;d like it. If
        you would like to see more photos or view the layout of the house, visit the{" "}
        <a
          href="https://www.logiecountryhouse.co.uk/logie-country-house-floor-plans/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-rose-200 underline underline-offset-2 hover:text-rose-100"
        >
          Logie website
        </a>
        .
      </p>
      <div className="flex flex-col gap-4 rounded-md border border-white/15 bg-[#0f1724]/50 p-4 text-sm sm:flex-row">
        <div className="space-y-3 sm:w-64 sm:shrink-0">
          {room.photos.map(({ src, alt }) => (
            <Image
              key={src.src}
              src={src}
              alt={alt}
              placeholder="blur"
              sizes="(min-width: 640px) 16rem, 100vw"
              className="max-h-80 w-full rounded object-cover"
            />
          ))}
        </div>
        <div className="space-y-1 text-white/80">
          <p className="text-lg font-medium text-white">{room.name}</p>
          <p>{floorLabel(room.floor)}</p>
          <p>{room.beds}</p>
          <p>Bathroom: {room.bathroom}</p>
          {room.extraBeds ? (
            <p>
              Space for children&apos;s beds: {room.extraBeds}. The house has five camp beds and
              five cots to share between everyone.
            </p>
          ) : (
            <p>No space for camp beds or cots</p>
          )}
        </div>
      </div>

      {sharers.length > 0 ? (
        <p className="rounded-md border border-amber-300/40 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">
          This is a shared room. You&apos;d be sharing it with {formatNames(sharers)}.
        </p>
      ) : null}

      <div className="space-y-3 text-sm">
        {DECISIONS.map(({ value, label }) => (
          <label key={value} className="flex items-start gap-3">
            <input
              type="radio"
              name="roomDecision"
              className="mt-1"
              checked={decision === value}
              onChange={() => onDecisionChange(value)}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>

      {decision === "SELECTED_NIGHTS" ? (
        <div className="space-y-3 rounded-md border border-white/15 p-4 text-sm">
          <p className="text-white/85">Which nights would you like?</p>
          {NIGHTS.map(({ value, label }) => (
            <label key={value} className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={nights[value]}
                onChange={(event) => onNightsChange({ ...nights, [value]: event.target.checked })}
              />
              {label}
            </label>
          ))}
        </div>
      ) : null}
    </>
  );
}
