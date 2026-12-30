import type { ComponentProps, ReactNode } from "react";

const CONTROL_CLASS =
  "w-full rounded-md border border-white/20 bg-[#0f1724] px-3 py-2 text-white outline-none ring-offset-2 focus:ring-2 focus:ring-rose-300";

export function Input(props: Omit<ComponentProps<"input">, "className">) {
  return <input {...props} className={CONTROL_CLASS} />;
}

export function Select({
  options,
  ...props
}: Omit<ComponentProps<"select">, "className"> & { options?: readonly string[] }) {
  return (
    <select {...props} className={CONTROL_CLASS}>
      {options?.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      )) ?? props.children}
    </select>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="space-y-2">
      <span className="block text-sm text-white/90">{label}</span>
      {children}
    </label>
  );
}

const BUTTON_CLASSES = {
  primary:
    "border border-white/30 bg-white/20 px-4 py-2 font-medium text-white transition hover:bg-white/40",
  accent: "bg-rose-400 px-4 py-2 font-medium text-[#1a2332] transition hover:bg-rose-300",
  // Size and text colour vary, so set them with className.
  outline: "border border-white/30 hover:bg-white/10",
  warning: "border border-amber-300/60 px-4 py-2 text-amber-100 hover:bg-amber-300/20",
  danger:
    "border border-rose-300/60 px-3 py-2 text-sm text-rose-200 hover:bg-rose-400/20",
};

export function Button({
  variant,
  className = "",
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant: keyof typeof BUTTON_CLASSES }) {
  return (
    <button
      {...props}
      type={type}
      className={`rounded-md disabled:opacity-50 ${BUTTON_CLASSES[variant]} ${className}`}
    />
  );
}

export function WarningNote({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-md border border-amber-300/40 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">
      {children}
    </p>
  );
}
