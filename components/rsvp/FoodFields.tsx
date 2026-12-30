import type { ReactNode } from "react";
import RadioPair from "@/components/rsvp/RadioPair";
import { Field, Input } from "@/components/ui/form";
import { DIETARY_LABELS, DIETARY_REQUIREMENTS } from "@/lib/dietary";
import {
  asksAboutChildMeal,
  type ChildValues,
  type DietaryValues,
  getFormState,
  type RsvpFormValues,
} from "@/lib/rsvp-form";
import { hasNamedSecondGuest, type Invitation } from "@/lib/rsvp-types";

function DietaryFields({
  value,
  onChange,
}: {
  value: DietaryValues;
  onChange: (value: DietaryValues) => void;
}) {
  return (
    <>
      <div className="grid gap-3 text-sm sm:grid-cols-2">
        {DIETARY_REQUIREMENTS.map((requirement) => (
          <label key={requirement} className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={value.requirements.includes(requirement)}
              onChange={(event) =>
                onChange({
                  ...value,
                  requirements: event.target.checked
                    ? [...value.requirements, requirement]
                    : value.requirements.filter((item) => item !== requirement),
                })
              }
            />
            {DIETARY_LABELS[requirement]}
          </label>
        ))}
      </div>
      <Field label="Allergies or other restrictions">
        <Input
          value={value.notes}
          maxLength={500}
          onChange={(event) => onChange({ ...value, notes: event.target.value })}
        />
      </Field>
    </>
  );
}

function PersonFields({ name, children }: { name: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-4 rounded-md border border-white/15 p-4">
      <legend className="px-2 font-medium">{name}</legend>
      {children}
    </fieldset>
  );
}

type FoodFieldsProps = {
  guest: Invitation;
  values: RsvpFormValues;
  onChange: (changes: Partial<RsvpFormValues>) => void;
};

export default function FoodFields({ guest, values, onChange }: FoodFieldsProps) {
  const { primaryIsComing, secondIsComing, thirdIsComing } = getFormState(guest, values);
  const secondName = hasNamedSecondGuest(guest.userType)
    ? guest.secondaryGuestName
    : values.plusOneName.trim();

  function updateChild(index: number, changes: Partial<ChildValues>) {
    onChange({
      children: values.children.map((child, i) =>
        i === index ? { ...child, ...changes } : child,
      ),
    });
  }

  return (
    <>
      <p className="text-white/85">
        Tick anything that applies, and leave it blank if there&apos;s nothing we need to know.
      </p>

      {primaryIsComing ? (
        <PersonFields name={guest.primaryGuestName}>
          <DietaryFields
            value={values.primaryDietary}
            onChange={(primaryDietary) => onChange({ primaryDietary })}
          />
        </PersonFields>
      ) : null}

      {secondIsComing ? (
        <PersonFields name={secondName || "Your guest"}>
          <DietaryFields
            value={values.secondaryDietary}
            onChange={(secondaryDietary) => onChange({ secondaryDietary })}
          />
        </PersonFields>
      ) : null}

      {thirdIsComing ? (
        <PersonFields name={guest.tertiaryGuestName || "Your guest"}>
          <DietaryFields
            value={values.tertiaryDietary}
            onChange={(tertiaryDietary) => onChange({ tertiaryDietary })}
          />
        </PersonFields>
      ) : null}

      {values.bringingChildren
        ? values.children.map((child, index) => {
            const asksMeal = asksAboutChildMeal(child);
            return (
              <PersonFields key={`${child.id ?? "new"}-${index}`} name={child.name.trim()}>
                {asksMeal ? (
                  <div className="space-y-3">
                    <p className="text-sm text-white/90">Do they need a meal?</p>
                    <RadioPair
                      name={`needsMeal-${index}`}
                      label={`Does ${child.name.trim()} need a meal?`}
                      value={child.needsMeal}
                      onChange={(needsMeal) => updateChild(index, { needsMeal })}
                      noLabel="No, we'll bring food"
                    />
                  </div>
                ) : null}
                {!asksMeal || child.needsMeal ? (
                  <DietaryFields
                    value={child.dietary}
                    onChange={(dietary) => updateChild(index, { dietary })}
                  />
                ) : null}
              </PersonFields>
            );
          })
        : null}
    </>
  );
}
