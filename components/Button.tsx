import Link from "next/link";

const styles = {
  primary: "bg-matcha text-white hover:bg-[#3a521a]",
  ink: "bg-ink text-white hover:bg-black",
  outline: "border border-ink text-ink hover:bg-paper-2",
};

type Common = { variant?: keyof typeof styles; className?: string; children: React.ReactNode };

export function Button({ variant = "primary", className = "", ...rest }: Common & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={`block min-h-11 w-full rounded px-3 py-3 text-center text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-45 ${styles[variant]} ${className}`} {...rest} />;
}

export function ButtonLink({ variant = "primary", className = "", href, children }: Common & { href: string }) {
  return <Link href={href} className={`block min-h-11 w-full rounded px-3 py-3 text-center text-sm font-semibold ${styles[variant]} ${className}`}>{children}</Link>;
}
