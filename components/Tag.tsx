export function Tag({ tone = "ok", children }: { tone?: "ok" | "warn"; children: React.ReactNode }) {
  return <span className={`inline-block rounded-[3px] px-1.5 py-px text-[11px] font-semibold ${tone === "ok" ? "bg-matcha-tint text-matcha-ink" : "bg-amber-tint text-amber-ink"}`}>{children}</span>;
}
