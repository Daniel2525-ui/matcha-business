"use client";
import Image from "next/image";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { ButtonLink } from "@/components/Button";
import { QtyStepper } from "@/components/QtyStepper";
import { Tag } from "@/components/Tag";
import { TopBar } from "@/components/TopBar";
import { findDrink, findProduct } from "@/lib/catalog";
import { lineDetails, lineName } from "@/lib/describe";
import { peso } from "@/lib/money";
import { bagSubtotal, linePrice, unavailableLines } from "@/lib/pricing";
import { useDemo } from "@/lib/store";

export default function Bag() {
  const { ready, state, setLine } = useDemo();
  const bag = ready ? state.bag : [];
  const bad = unavailableLines(bag, ready ? state.soldOut : []);

  return (
    <AppShell footer={bag.length > 0 && (
      bad.length ? <p className="py-3 text-center font-semibold text-amber-ink">Remove sold-out items to check out.</p>
        : <ButtonLink href="/checkout">Checkout</ButtonLink>
    )}>
      <TopBar back title="Your order" bag={false} />
      <div className="px-4 pb-4">
        {ready && bag.length === 0 && (
          <div className="py-10 text-center">
            <p className="font-serif text-xl">Your order is empty.</p>
            <Link href="/menu" className="mt-3 inline-block font-semibold underline underline-offset-[3px]">See the menu</Link>
          </div>
        )}
        <ul>
          {bag.map((l, i) => {
            const photo = l.kind === "drink" ? findDrink(l.drinkId)?.photo : findProduct(l.productId)?.photo;
            return (
              <li key={i} className="flex gap-3 border-b border-line py-3">
                {photo && <Image src={photo} alt="" width={62} height={62} className="size-[62px] flex-none rounded-[3px] object-cover" />}
                <div className="flex-1">
                  <p className="font-semibold">{lineName(l)}</p>
                  <p className="text-soft">{lineDetails(l)}</p>
                  {bad.includes(i) && <Tag tone="warn">Sold out</Tag>}
                  <div className="mt-1 flex gap-4 text-xs">
                    {l.kind === "drink" && !bad.includes(i) && <Link href={`/menu/${l.drinkId}?edit=${i}`} className="py-1.5 font-semibold underline underline-offset-[3px]">Edit</Link>}
                    <button onClick={() => setLine(i, null)} className="py-1.5 font-semibold underline underline-offset-[3px]">Remove</button>
                  </div>
                </div>
                <div className="flex flex-col items-end justify-between">
                  <span className="num">{peso(linePrice(l))}</span>
                  <QtyStepper value={l.qty} onChange={(qty) => setLine(i, { ...l, qty })} label={`Quantity of ${lineName(l)}`} />
                </div>
              </li>
            );
          })}
        </ul>
        {bag.length > 0 && (
          <>
            <p className="num flex justify-between pt-3 font-semibold"><span>Subtotal</span><span>{peso(bagSubtotal(bag))}</span></p>
            <p className="text-xs text-soft">Delivery or shipping fee, if any, is added at checkout.</p>
          </>
        )}
      </div>
    </AppShell>
  );
}
