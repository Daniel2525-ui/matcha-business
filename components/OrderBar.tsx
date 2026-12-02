"use client";
import Link from "next/link";
import { peso } from "@/lib/money";
import { bagSubtotal } from "@/lib/pricing";
import { useDemo } from "@/lib/store";

/** Stays above the tabs once something is in the order, so customers always see where it went. */
export function OrderBar() {
  const { ready, state } = useDemo();
  const count = ready ? state.bag.reduce((n, l) => n + l.qty, 0) : 0;
  if (count === 0) return null;
  return (
    <div className="bg-paper px-4 pb-2 pt-2">
      <Link href="/bag" className="flex min-h-12 items-center justify-between rounded bg-matcha px-4 font-semibold text-white">
        <span className="num">{count} {count === 1 ? "item" : "items"} · {peso(bagSubtotal(state.bag))}</span>
        <span>View order →</span>
      </Link>
    </div>
  );
}
