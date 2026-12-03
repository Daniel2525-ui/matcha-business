"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { ButtonLink } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { TopBar } from "@/components/TopBar";
import { AREAS } from "@/lib/catalog";
import { dateKey, to12h, weekday } from "@/lib/dates";
import { lineDetails, lineName } from "@/lib/describe";
import { peso } from "@/lib/money";
import { linePrice } from "@/lib/pricing";
import { STATUS_LABEL, statusFlow } from "@/lib/rules";
import { useDemo } from "@/lib/store";

const PAY = { at_pickup: "Pay at pickup", cod: "Cash on delivery", ewallet: "Paid with GCash" };

function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const { ready, state, now } = useDemo();
  if (!ready) return <AppShell><TopBar /></AppShell>;

  const order = state.orders.find((o) => String(o.id) === id);
  if (!order) {
    return (
      <AppShell tabs>
        <TopBar />
        <div className="px-4 py-10 text-center">
          <p className="font-serif text-xl">We couldn&apos;t find that order.</p>
          <p className="mt-1 text-soft">Orders are kept in this browser for today only.</p>
          <Link href="/menu" className="mt-3 inline-block font-semibold underline underline-offset-[3px]">Back to the menu</Link>
        </div>
      </AppShell>
    );
  }

  const f = order.fulfilment;
  const stop = f.mode === "pickup" ? state.stops.find((s) => s.id === f.stopId) : undefined;
  const where =
    f.mode === "pickup" ? `Pick up at ${stop?.place ?? "the stand"}`
    : f.mode === "delivery" ? `Delivering to ${f.address}${f.areaId ? `, ${AREAS.find((a) => a.id === f.areaId)?.name ?? ""}` : ""}`
    : `Shipping to ${f.address}`;
  const when =
    f.mode === "pickup" && stop ? `${stop.date === dateKey(now) ? "Today" : weekday(stop.date, "long")}${f.slot ? ` at ${to12h(f.slot)}` : `, ${to12h(stop.start)} – ${to12h(stop.end)}`}`
    : f.mode === "delivery" ? "As soon as it's ready" : "Arrives in 2–4 days";
  const flow = statusFlow(order);
  const at = flow.indexOf(order.status);

  return (
    <AppShell footer={<ButtonLink href="/menu" variant="ink">Back to menu</ButtonLink>}>
      <TopBar />
      <div className="px-4 pb-6 text-center">
        <Icon name="check" className="mx-auto size-11 text-matcha" />
        <h1 className="num mt-2 font-serif text-[22px] tracking-[-0.015em]">Order #{order.id} is in</h1>
        <p className="text-soft">{where}<br />{when}</p>
      </div>

      <div className="px-4">
        {order.status === "cancelled" ? (
          <p className="rounded bg-amber-tint px-3 py-2.5 text-amber-ink">This order was cancelled.</p>
        ) : (
          <ol aria-label="Order progress" className="border-t border-line pt-2">
            {flow.map((s, i) => (
              <li key={s} aria-current={i === at ? "step" : undefined}
                className={`flex justify-between py-1.5 ${i <= at ? "font-semibold" : "text-soft"}`}>
                <span>{STATUS_LABEL[s]}</span>
                {i === at && <span className="rounded-[3px] bg-matcha-tint px-1.5 text-[11px] text-matcha-ink">Now</span>}
              </li>
            ))}
          </ol>
        )}

        <h2 className="mt-5 text-xs font-semibold">Your order</h2>
        <ul className="num">
          {order.lines.map((l, i) => (
            <li key={i} className="flex justify-between gap-3 py-1">
              <span>{l.qty > 1 && `${l.qty} × `}{lineName(l)}<span className="block text-xs text-soft">{lineDetails(l)}</span></span>
              <span>{peso(linePrice(l))}</span>
            </li>
          ))}
          {order.fee > 0 && <li className="flex justify-between py-1"><span>{f.mode === "ship" ? "Shipping" : "Delivery"}</span><span>{peso(order.fee)}</span></li>}
          <li className="mt-1 flex justify-between border-t border-line pt-2 font-semibold"><span>{PAY[order.payment]}{order.gcashRef && <span className="block text-xs font-normal text-soft">Ref. {order.gcashRef}</span>}</span><span>{peso(order.total)}</span></li>
        </ul>
      </div>
    </AppShell>
  );
}

export default function Page() {
  return <Suspense><OrderPage /></Suspense>;
}
