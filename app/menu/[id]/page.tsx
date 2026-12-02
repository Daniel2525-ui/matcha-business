"use client";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { OptionGrid } from "@/components/OptionGrid";
import { QtyStepper } from "@/components/QtyStepper";
import { TopBar } from "@/components/TopBar";
import { defaultChoice, findDrink, MILK_PRICE, SIZE_OZ, SIZE_PRICE, SWEETNESS, TOPPINGS } from "@/lib/catalog";
import { peso } from "@/lib/money";
import { linePrice } from "@/lib/pricing";
import { useDemo } from "@/lib/store";
import type { BagLine, Drink, DrinkChoice, Milk, Size } from "@/lib/types";

const plus = (n: number) => (n ? `+${peso(n)}` : undefined);

function DrinkPage() {
  const { id } = useParams<{ id: string }>();
  const edit = useSearchParams().get("edit");
  const { ready, state } = useDemo();
  const drink = findDrink(id);
  const editIndex = edit === null ? -1 : Number(edit);
  const line = ready ? state.bag[editIndex] : undefined;
  const editing = line?.kind === "drink" && line.drinkId === id ? line : undefined;

  if (!drink) {
    return (
      <AppShell tabs>
        <TopBar back />
        <div className="px-4 py-10 text-center">
          <p className="font-serif text-xl">We couldn&apos;t find that drink.</p>
          <Link href="/menu" className="mt-3 inline-block font-semibold underline underline-offset-[3px]">Back to the menu</Link>
        </div>
      </AppShell>
    );
  }

  if (!ready) return <AppShell><TopBar back /></AppShell>;
  return <DrinkForm key={editIndex} drink={drink} editing={editing} editIndex={editIndex} />;
}

function DrinkForm({ drink, editing, editIndex }: { drink: Drink; editing?: Extract<BagLine, { kind: "drink" }>; editIndex: number }) {
  const router = useRouter();
  const { ready, state, addToBag, setLine } = useDemo();
  const [choice, setChoice] = useState<DrinkChoice>(editing?.choice ?? defaultChoice(drink));
  const [qty, setQty] = useState(editing?.qty ?? 1);

  const set = (patch: Partial<DrinkChoice>) => setChoice({ ...choice, ...patch });
  const line: BagLine = { kind: "drink", drinkId: drink.id, choice, qty };
  const soldOut = ready ? state.soldOut : [];
  const blocked = !ready || (state.paused && !editing) || soldOut.includes(drink.id);

  const save = () => {
    if (editing) { setLine(editIndex, line); router.push("/bag"); }
    else { addToBag(line); router.push("/menu"); }
  };

  return (
    <AppShell footer={
      <div className="flex items-center gap-3">
        <QtyStepper value={qty} onChange={setQty} />
        <Button onClick={save} disabled={blocked} className="flex-1">
          {editing ? "Update order" : "Add to order"} · <span className="num">{peso(linePrice(line))}</span>
        </Button>
      </div>
    }>
      <div className="relative h-[150px]">
        <Image src={drink.photo} alt={drink.name} fill sizes="430px" className="object-cover" />
        <button onClick={() => router.back()} aria-label="Back" className="absolute left-2.5 top-2.5 grid size-11 place-items-center rounded-full bg-black/55 text-white"><Icon name="back" /></button>
      </div>
      <div className="px-4 pb-4 pt-3">
        <h1 className="font-serif text-[22px] leading-tight tracking-[-0.015em]">{drink.name}</h1>
        <p className="text-soft">{drink.blurb}</p>
        {ready && state.paused && !editing && <p role="status" className="mt-3 rounded bg-amber-tint px-3 py-2 text-amber-ink">Drink orders are paused for a moment.</p>}

        {drink.temps.length > 1 && (
          <OptionGrid label="Hot or iced" columns={2} value={choice.temp} onChange={(temp) => set({ temp })}
            options={drink.temps.map((t) => ({ value: t, label: t === "hot" ? "Hot" : "Iced" }))} />
        )}
        <OptionGrid<Size> label="Size" columns={3} value={choice.size} onChange={(size) => set({ size })}
          options={(["S", "M", "L"] as Size[]).map((s) => ({ value: s, label: { S: "Small", M: "Medium", L: "Large" }[s], sub: [`${SIZE_OZ[s]} oz`, plus(SIZE_PRICE[s])].filter(Boolean).join(" · ") }))} />
        {drink.hasMilk && (
          <OptionGrid<Milk> label="Milk" columns={3} value={choice.milk ?? "fresh"} onChange={(milk) => set({ milk })}
            options={(["fresh", "oat", "almond"] as Milk[]).map((m) => ({ value: m, label: m[0].toUpperCase() + m.slice(1), sub: plus(MILK_PRICE[m]) }))} />
        )}
        <OptionGrid label="Sweetness" columns={5} value={choice.sweetness} onChange={(sweetness) => set({ sweetness })}
          options={SWEETNESS.map((s) => ({ value: s, label: `${s}%` }))} />
        <OptionGrid multi label="Toppings" hint="optional, any" columns={2} value={choice.toppings} onChange={(toppings) => set({ toppings })}
          options={TOPPINGS.map((t) => {
            const out = soldOut.includes(t.id);
            return { value: t.id, label: out ? `${t.name} (sold out)` : `${t.name} +${peso(t.price)}`, disabled: out && !choice.toppings.includes(t.id) };
          })} />
      </div>
    </AppShell>
  );
}

export default function Page() {
  return <Suspense><DrinkPage /></Suspense>;
}
