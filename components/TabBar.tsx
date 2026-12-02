"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./Icon";

const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/menu", label: "Menu", icon: "cup" },
  { href: "/catering", label: "Catering", icon: "cal" },
  { href: "/shop", label: "Shop", icon: "tin" },
];

export function TabBar() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="sticky bottom-0 flex border-t border-line bg-paper pb-[max(env(safe-area-inset-bottom),8px)] pt-2">
      {TABS.map((t) => {
        const on = t.href === "/" ? path === "/" : path.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined}
            className={`flex min-h-11 flex-1 flex-col items-center gap-0.5 text-[11px] ${on ? "font-semibold text-ink" : "text-soft"}`}>
            <Icon name={t.icon} />
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
