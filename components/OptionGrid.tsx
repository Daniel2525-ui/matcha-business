"use client";

export interface Option<T> { value: T; label: string; sub?: string; disabled?: boolean }

type Props<T> = {
  label: string; hint?: string; options: Option<T>[]; columns: number;
} & ({ multi?: false; value: T; onChange: (v: T) => void } | { multi: true; value: T[]; onChange: (v: T[]) => void });

export function OptionGrid<T extends string | number>(props: Props<T>) {
  const { label, hint, options, columns } = props;
  const isOn = (v: T) => (props.multi ? props.value.includes(v) : props.value === v);
  const pick = (v: T) => {
    if (props.multi) props.onChange(isOn(v) ? props.value.filter((x) => x !== v) : [...props.value, v]);
    else props.onChange(v);
  };
  return (
    <fieldset className="mt-4">
      <legend className="mb-1.5 flex w-full justify-between text-xs font-semibold">
        {label}{hint && <span className="font-normal text-soft">{hint}</span>}
      </legend>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {options.map((o) => {
          const on = isOn(o.value);
          return (
            <button key={String(o.value)} type="button" disabled={o.disabled} aria-pressed={on} onClick={() => pick(o.value)}
              className={`min-h-11 rounded border px-1.5 py-2 text-center text-xs transition-colors ${
                on ? "border-ink bg-ink text-white" : o.disabled ? "border-line bg-transparent text-[#76735f] line-through" : "border-line bg-paper-2 hover:border-ink"}`}>
              {o.label}
              {o.sub && <span className={`block text-[11px] ${on ? "text-[#d9d5c6]" : "text-soft"}`}>{o.sub}</span>}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
