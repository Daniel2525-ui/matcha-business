import { useId } from "react";

type Props = { label: string; hint?: string; error?: string; as?: "input" | "select" | "textarea"; children?: React.ReactNode }
  & React.InputHTMLAttributes<HTMLInputElement> & React.SelectHTMLAttributes<HTMLSelectElement> & React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export function Field({ label, hint, error, as = "input", children, ...rest }: Props) {
  const id = useId();
  const cls = "w-full border-0 border-b bg-transparent py-2 text-[14px] placeholder:text-soft focus:outline-none focus-visible:border-b-2 " + (error ? "border-[#9b3b1c]" : "border-ink");
  const Tag = as;
  return (
    <div className="mt-4">
      <label htmlFor={id} className="flex justify-between text-xs font-semibold">{label}{hint && <span className="font-normal text-soft">{hint}</span>}</label>
      <Tag id={id} className={cls} aria-invalid={!!error} aria-describedby={error ? id + "-e" : undefined} {...(rest as object)}>{children}</Tag>
      {error && <p id={id + "-e"} className="mt-1 text-xs text-[#9b3b1c]">{error}</p>}
    </div>
  );
}
