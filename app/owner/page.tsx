"use client";
import { useState } from "react";
import { dateKey } from "@/lib/dates";
import { todayStop } from "@/lib/schedule";
import { useDemo } from "@/lib/store";
import { MenuTab, OrdersTab, RequestsTab, ScheduleTab } from "./tabs";

const TABS = ["Orders", "Requests", "Schedule", "Menu"] as const;
type Tab = (typeof TABS)[number];

export default function Owner() {
  const { ready, state, now, reset } = useDemo();
  const [tab, setTab] = useState<Tab>("Orders");
  if (!ready) return <div className="mx-auto min-h-dvh max-w-[430px] bg-paper-2" />;

  const stop = todayStop(state.stops, now);
  const todayCount = state.orders.filter((o) => o.status !== "cancelled" && dateKey(new Date(o.createdAt)) === dateKey(now)).length;
  const pending = state.requests.filter((r) => r.status === "pending").length;

  return (
    <div className="mx-auto flex min-h-dvh max-w-[430px] flex-col bg-paper-2 text-[13px] leading-[1.45] shadow-[0_0_40px_#0000000f]">
      <header className="flex items-baseline justify-between px-4 pb-2 pt-4">
        <h1 className="num font-semibold">Today{stop && ` · ${stop.place}`} · {todayCount} {todayCount === 1 ? "order" : "orders"}</h1>
        <span className="text-soft">Owner</span>
      </header>
      <p className="px-4 pb-2 text-xs text-soft">Demo · anyone with this link can see these orders</p>
      <div role="tablist" className="mx-4 flex gap-4 border-b border-line">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`-mb-px min-h-11 border-b-2 ${tab === t ? "border-ink font-semibold" : "border-transparent text-soft"}`}>
            {t}{t === "Requests" && pending > 0 && <span className="num ml-1 rounded-[3px] bg-amber-tint px-1 text-[11px] text-amber-ink">{pending}</span>}
          </button>
        ))}
      </div>
      <main className="flex-1 px-4 pb-6">
        {tab === "Orders" && <OrdersTab />}
        {tab === "Requests" && <RequestsTab />}
        {tab === "Schedule" && <ScheduleTab />}
        {tab === "Menu" && <MenuTab />}
      </main>
      <footer className="border-t border-line px-4 py-4">
        <button className="font-semibold underline underline-offset-[3px]"
          onClick={() => confirm("Reset all demo data? Orders, requests and schedule changes will be cleared.") && reset()}>
          Reset demo data
        </button>
      </footer>
    </div>
  );
}
