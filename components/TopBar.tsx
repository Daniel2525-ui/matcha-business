"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "./Icon";
import { useDemo } from "@/lib/store";

export function TopBar({ title, back, bag = true, overlay, brand }: { title?: string; back?: boolean; bag?: boolean; overlay?: boolean; brand?: boolean }) {
  const router = useRouter();
  const { ready, state } = useDemo();
  const count = ready ? state.bag.reduce((n, l) => n + l.qty, 0) : 0;
  return (
    <header className={`flex items-center justify-between px-4 pb-2.5 pt-3.5 ${overlay ? "absolute inset-x-0 top-0 z-10 text-white" : ""}`}>
      {back ? (
        <button onClick={() => router.back()} aria-label="Back" className="-ml-2 grid size-11 place-items-center"><Icon name="back" /></button>
      ) : (
        <span className={brand ? "font-serif text-xl font-semibold tracking-tight" : "font-serif text-2xl tracking-tight"}>{title}</span>
      )}
      {back && title && <span className="text-[13px] font-semibold">{title}</span>}
      {bag ? (
        <Link href="/bag" aria-label={`Your order, ${count} ${count === 1 ? "item" : "items"}`} className="relative -mr-2 grid size-11 place-items-center">
          <Icon name="bag" />
          {count > 0 && <span className="num absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-matcha px-1 text-[10px] font-semibold text-white">{count}</span>}
        </Link>
      ) : <span className="size-11" />}
    </header>
  );
}
