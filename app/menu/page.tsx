"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Tag } from "@/components/Tag";
import { TopBar } from "@/components/TopBar";
import { DRINKS } from "@/lib/catalog";
import { peso } from "@/lib/money";
import { useDemo } from "@/lib/store";
import type { Category } from "@/lib/types";

const TABS: { id: Category; label: string }[] = [
  { id: "lattes", label: "Lattes" }, { id: "pure", label: "Pure matcha" }, { id: "seasonal", label: "Seasonal" },
];

export default function Menu() {
  const { ready, state } = useDemo();
  const [tab, setTab] = useState<Category>("lattes");

  return (
    <AppShell tabs orderBar>
      <TopBar title="Menu" />
      <div className="px-4">
        {ready && state.paused && (
          <p role="status" className="mb-3 rounded bg-amber-tint px-3 py-2.5 text-amber-ink">We&apos;ve paused online drink orders for a moment. The shop is still open.</p>
        )}
        <div role="tablist" className="flex gap-4 border-b border-line">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
              className={`-mb-px min-h-11 border-b-2 ${tab === t.id ? "border-ink font-semibold" : "border-transparent text-soft"}`}>{t.label}</button>
          ))}
        </div>
        <ul>
          {DRINKS.filter((d) => d.category === tab).map((d) => {
            const out = ready && state.soldOut.includes(d.id);
            const body = (
              <>
                <Image src={d.photo} alt="" width={62} height={62} className="size-[62px] flex-none rounded-[3px] object-cover" />
                <div className="flex-1">
                  <p className="font-semibold">{d.name}</p>
                  {out ? <Tag tone="warn">Sold out today</Tag> : <p className="text-soft">{d.blurb}</p>}
                </div>
                <span className="num">{peso(d.basePrice)}</span>
              </>
            );
            return (
              <li key={d.id} className="border-b border-line">
                {out ? <div className="flex gap-3 py-3 opacity-60" aria-disabled>{body}</div>
                  : <Link href={`/menu/${d.id}`} className="flex gap-3 py-3">{body}</Link>}
              </li>
            );
          })}
        </ul>
      </div>
    </AppShell>
  );
}
