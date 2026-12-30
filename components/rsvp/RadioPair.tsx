type RadioPairProps = {
  name: string;
  value: boolean;
  onChange: (value: boolean) => void;
  yesLabel?: string;
  noLabel?: string;
  yesDisabled?: boolean;
};

export default function RadioPair({
  name,
  value,
  onChange,
  yesLabel = "Yes",
  noLabel = "No",
  yesDisabled,
}: RadioPairProps) {
  return (
    <div className="flex gap-4 text-sm">
      <label>
        <input
          type="radio"
          name={name}
          checked={value}
          onChange={() => onChange(true)}
          disabled={yesDisabled}
        />{" "}
        {yesLabel}
      </label>
      <label>
        <input type="radio" name={name} checked={!value} onChange={() => onChange(false)} />{" "}
        {noLabel}
      </label>
    </div>
  );
}
