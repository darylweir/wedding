import { Input } from "@/components/ui/form";
import type { ChildValues } from "@/lib/rsvp-form";

type ChildrenFieldsProps = {
  items: ChildValues[];
  onChange: (items: ChildValues[]) => void;
};

export default function ChildrenFields({ items, onChange }: ChildrenFieldsProps) {
  function updateChild(index: number, changes: Partial<ChildValues>) {
    onChange(items.map((child, i) => (i === index ? { ...child, ...changes } : child)));
  }

  return (
    <div className="space-y-4">
      {items.map((child, index) => (
        <div
          key={`${child.id ?? "new"}-${index}`}
          className="rounded-md border border-white/15 p-4 space-y-3"
        >
          <Input
            value={child.name}
            onChange={(event) => updateChild(index, { name: event.target.value })}
            placeholder="Child name"
            required
          />
          <Input
            type="number"
            min={0}
            max={17}
            value={child.age}
            onChange={(event) => updateChild(index, { age: event.target.value })}
            placeholder="Age"
            required
          />
          <Input
            value={child.dietaryPreferences}
            onChange={(event) => updateChild(index, { dietaryPreferences: event.target.value })}
            placeholder="Dietary preferences (optional)"
          />
          <button
            type="button"
            onClick={() => onChange(items.filter((_, i) => i !== index))}
            className="text-sm text-rose-200 underline"
          >
            Remove child
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...items, { name: "", age: "", dietaryPreferences: "" }])}
        className="rounded-md border border-white/30 px-3 py-2 text-sm"
      >
        Add child
      </button>
    </div>
  );
}
