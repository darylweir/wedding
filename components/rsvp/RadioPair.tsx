type RadioPairProps = {
  name: string;
  /** Read out by screen readers to say what is being asked. */
  label: string;
  /** Null until the guest chooses. */
  value: boolean | null;
  onChange: (value: boolean) => void;
  yesLabel?: string;
  noLabel?: string;
};

export default function RadioPair({
  name,
  label,
  value,
  onChange,
  yesLabel = "Yes",
  noLabel = "No",
}: RadioPairProps) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
      <label>
        <input
          type="radio"
          name={name}
          checked={value === true}
          onChange={() => onChange(true)}
        />{" "}
        {yesLabel}
      </label>
      <label>
        <input
          type="radio"
          name={name}
          checked={value === false}
          onChange={() => onChange(false)}
        />{" "}
        {noLabel}
      </label>
    </div>
  );
}
