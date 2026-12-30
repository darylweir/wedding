import { Field, Input } from "@/components/ui/form";
import { type ChildValues, newChild } from "@/lib/rsvp-form";

type ChildrenFieldsProps = {
  items: ChildValues[];
  onChange: (items: ChildValues[]) => void;
};

/** Names and ages only: meals are asked about on the food step. */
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
          <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
            <Field label="Child's name">
              <Input
                value={child.name}
                maxLength={120}
                onChange={(event) => updateChild(index, { name: event.target.value })}
              />
            </Field>
            <Field label="Age at the wedding">
              <Input
                type="number"
                min={0}
                max={17}
                value={child.age}
                onChange={(event) => updateChild(index, { age: event.target.value })}
              />
            </Field>
          </div>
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
        onClick={() => onChange([...items, newChild()])}
        className="rounded-md border border-white/30 px-3 py-2 text-sm"
      >
        {items.length > 0 ? "Add another child" : "Add child"}
      </button>
    </div>
  );
}
