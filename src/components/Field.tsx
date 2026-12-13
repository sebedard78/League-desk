import type { InputHTMLAttributes, ReactNode } from "react";

/** A labelled control, so every panel wears the same small type. */
export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="ld-label">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-[11px] leading-4 text-slate-500">{hint}</span> : null}
    </label>
  );
}

export function TextInput({
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`ld-input ${className}`} />;
}

export function NumberInput({
  value,
  onChange,
  className = "",
  ...props
}: {
  value: number;
  onChange: (value: number) => void;
  className?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return (
    <input
      {...props}
      type="number"
      inputMode="decimal"
      value={Number.isFinite(value) ? value : 0}
      onChange={(event) => onChange(Number(event.target.value))}
      onFocus={(event) => event.currentTarget.select()}
      className={`ld-input ${className}`}
    />
  );
}

export function Button({
  variant = "solid",
  className = "",
  ...props
}: {
  variant?: "solid" | "outline" | "ghost" | "danger";
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const styles: Record<string, string> = {
    solid: "bg-emerald-700 text-white hover:bg-emerald-800 border border-emerald-700",
    outline: "bg-white text-slate-800 hover:bg-slate-50 border border-slate-300",
    ghost: "bg-transparent text-slate-600 hover:text-slate-900 border border-transparent",
    danger: "bg-white text-red-700 hover:bg-red-50 border border-red-200",
  };
  return (
    <button
      {...props}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 px-3.5 py-2 text-[12px] font-semibold uppercase tracking-[0.1em] transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${styles[variant]} ${className}`}
    />
  );
}
