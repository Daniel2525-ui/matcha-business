"use client";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { TopBar } from "@/components/TopBar";
import { lineName } from "@/lib/describe";
import { peso } from "@/lib/money";
import { isFinished, STATUS_LABEL } from "@/lib/rules";
import { useDemo } from "@/lib/store";

export default function Orders() {
  const { ready, state } = useDemo();
  const active = ready ? state.orders.filter((o) => !isFinished(o)).sort((a, b) => b.id - a.id) : [];

  return (
    <AppShell tabs>
      <TopBar back title="Your orders" />
      <ul className="px-4">
        {ready && active.length === 0 && <li className="py-10 text-center text-soft">No orders in progress.</li>}
        {active.map((o) => (
          <li key={o.id} className="border-b border-line">
            <Link href={`/order/${o.id}`} className="num flex justify-between gap-3 py-3">
              <span><b>#{o.id}</b> · {STATUS_LABEL[o.status]}<span className="block text-soft">{o.lines.map(lineName).join(", ")}</span></span>
              <span>{peso(o.total)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </AppShell>
  );
}
