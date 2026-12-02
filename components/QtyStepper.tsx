"use client";

export function QtyStepper({ value, min = 1, onChange, label = "Quantity" }: { value: number; min?: number; onChange: (n: number) => void; label?: string }) {
  const btn = "grid size-9 place-items-center rounded border border-line bg-paper-2 text-base disabled:opacity-40";
  return (
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="One less">−</button>
      <span className="num w-5 text-center font-semibold" aria-live="polite">{value}</span>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} aria-label="One more">+</button>
    </div>
  );
}
