"use client";
import Image from "next/image";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Tag } from "@/components/Tag";
import { TopBar } from "@/components/TopBar";
import { PRODUCTS } from "@/lib/catalog";
import { peso } from "@/lib/money";
import { useDemo } from "@/lib/store";

export default function Shop() {
  const { ready, state, addToBag } = useDemo();
  const [added, setAdded] = useState<string>();

  const add = (productId: string) => {
    addToBag({ kind: "product", productId, qty: 1 });
    setAdded(productId);
    setTimeout(() => setAdded((a) => (a === productId ? undefined : a)), 1500);
  };

  return (
    <AppShell tabs orderBar>
      <TopBar title="Matcha powder" />
      <ul className="grid grid-cols-2 gap-x-2.5 gap-y-4 px-4">
        {PRODUCTS.map((p) => {
          const out = ready && state.soldOut.includes(p.id);
          return (
            <li key={p.id} className={out ? "opacity-60" : ""}>
              <Image src={p.photo} alt="" width={200} height={130} className="h-[130px] w-full rounded-[3px] object-cover" />
              <p className="mt-1.5 font-semibold">{p.name}</p>
              {p.blurb && <p className="text-soft">{p.blurb}</p>}
              <p className="num text-soft">{peso(p.price)}</p>
              {out ? <Tag tone="warn">Out of stock</Tag> : (
                <button onClick={() => add(p.id)} disabled={!ready}
                  className="mt-1.5 min-h-11 rounded border border-ink px-4 text-xs font-semibold hover:bg-paper-2" aria-live="polite">
                  {added === p.id ? "Added" : "Add"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="px-4 pb-6 pt-4 text-xs text-soft">Shipping by courier, 2–4 days. Or add drinks and get it with your order.</p>
    </AppShell>
  );
}
