import type { NightChoices, RoomDecision } from "@/lib/room-offer";
import type { RoomDetails } from "@/lib/rsvp-types";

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
  room: RoomDetails;
  decision: RoomDecision | null;
  nights: NightChoices;
  onDecisionChange: (decision: RoomDecision) => void;
  onNightsChange: (nights: NightChoices) => void;
};

export default function RoomFields({
  room,
  decision,
  nights,
  onDecisionChange,
  onNightsChange,
}: RoomFieldsProps) {
  return (
    <>
      <h2 className="text-2xl font-serif italic">Your room at Logie</h2>
      <p className="text-white/85">
        We&apos;ve reserved a room for you at the house. Please let us know if you&apos;d like it.{" "}
        <a
          href="https://www.logiecountryhouse.co.uk/logie-country-house-floor-plans/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-rose-200 underline underline-offset-2 hover:text-rose-100"
        >
          View the Logie floor plans
        </a>
        .
      </p>
      <div className="rounded-md border border-white/15 bg-[#0f1724]/50 p-4 space-y-1 text-sm">
        <p className="text-lg font-medium text-white">{room.name}</p>
        <p className="text-white/80">
          {room.floor === 0 ? "Ground floor" : `Floor ${room.floor}`}
        </p>
        <p className="text-white/80">{room.bedType}</p>
        <p className="text-white/80">
          {room.hasEnsuiteBathroom ? "Ensuite bathroom" : "Shared bathroom"}
        </p>
        {room.allowsCampBedsForChildren ? (
          <p className="text-white/80">Camp beds available for children</p>
        ) : null}
      </div>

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
