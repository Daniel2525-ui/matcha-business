"use client";
import Image from "next/image";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { ButtonLink } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { TopBar } from "@/components/TopBar";
import { addDays, dateKey, dayMonth, keyToDate, to12h, weekday } from "@/lib/dates";
import { isFinished, STATUS_LABEL } from "@/lib/rules";
import { comingUp, currentStay, daysLabel, todayStop, upcomingPublicStops } from "@/lib/schedule";
import { useDemo } from "@/lib/store";

const HERO = "https://images.unsplash.com/photo-1717603545758-88cc454db69b?w=1000&q=70&auto=format&fit=crop";

export default function Home() {
  const { ready, state, now, myOrders } = useDemo();
  const today = ready ? todayStop(state.stops, now) : undefined;
  const upcoming = ready ? upcomingPublicStops(state.stops, now).filter((s) => s.date !== dateKey(now)) : [];
  const next = upcoming[0];
  const stay = ready ? currentStay(state.stays, now) : undefined;
  const next3 = ready ? comingUp(state.stays, now).slice(0, 3) : [];
  // Open weekdays at the current place with no stop there: days off, shown so nobody makes the trip for nothing.
  const closedDays = stay ? Array.from({ length: 45 }, (_, i) => addDays(dateKey(now), i))
    .filter((d) => d <= stay.to && stay.days.includes(keyToDate(d).getDay()) && !state.stops.some((x) => x.date === d && x.visibility === "public"))
    .slice(0, 3) : [];
  const active = ready ? myOrders.filter((o) => !isFinished(o)).sort((a, b) => b.id - a.id) : [];

  return (
    <AppShell tabs>
      <div className="relative h-[300px]">
        <Image src={HERO} alt="Iced matcha latte on a wooden table" fill priority sizes="430px" className="object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(#0007,#0000_30%,#0000_45%,#000b)]" />
        <TopBar title="Matcha Co." brand overlay />
        <h1 className="absolute inset-x-4 bottom-4 font-serif text-[30px] leading-[1.05] tracking-[-0.02em] text-white">Whisked to order, wherever we pop up.</h1>
      </div>

      <div className="px-4 pt-3.5 pb-6">
        {ready && (
          <div className="flex items-start gap-2">
            <Icon name="pin" className="mt-0.5 size-5 flex-none" />
            {today ? (
              <div><p className="font-semibold">Today at {today.place}</p><p className="num text-soft">Open until {to12h(today.end)}</p></div>
            ) : next ? (
              <div><p className="font-semibold">Next stop: {weekday(next.date, "long")}, {next.place}</p><p className="num text-soft">{to12h(next.start)} – {to12h(next.end)}</p></div>
            ) : (
              <p className="font-semibold">No stops this week. Check back soon.</p>
            )}
          </div>
        )}

        {active[0] && (
          <div className="mt-3 flex items-center justify-between rounded border border-line bg-paper-2 px-3 py-2.5">
            <span className="num">Order #{active[0].id} · <b>{STATUS_LABEL[active[0].status]}</b></span>
            <span className="flex gap-3">
              {active.length > 1 && <Link href="/orders" className="font-semibold underline underline-offset-[3px]">+{active.length - 1} more</Link>}
              <Link href={`/order/${active[0].id}`} className="font-semibold underline underline-offset-[3px]">View</Link>
            </span>
          </div>
        )}

        <ButtonLink href="/menu" className="mt-3.5">Order now</ButtonLink>
        <div className="mt-2.5 flex justify-between">
          <Link href="/catering" className="py-2 font-semibold underline underline-offset-[3px]">Book us for an event</Link>
          <Link href="/shop" className="py-2 font-semibold underline underline-offset-[3px]">Shop powder</Link>
        </div>

        {ready && (
          <section className="mt-4">
            <h2 className="border-b border-line pb-2 font-semibold">Where to find the stand</h2>
            {stay ? (
              <div className="num border-b border-line py-2.5">
                <p className="flex justify-between gap-3"><b>{stay.place}</b><MapLink q={stay.address ?? stay.place} /></p>
                {stay.address && <p className="text-soft">{stay.address}</p>}
                <p>{daysLabel(stay.days)}, {to12h(stay.start)} – {to12h(stay.end)}</p>
                <p className="text-soft">Here until {weekday(stay.to)} {dayMonth(stay.to)}{closedDays.length > 0 && ` · closed ${closedDays.map(dayMonth).join(", ")}`}</p>
              </div>
            ) : null}
            {next3.length > 0 ? (
              <>
                <h3 className="pt-2.5 text-xs font-semibold text-soft">Coming up</h3>
                <ul>
                  {next3.map((st) => (
                    <li key={st.id} className="num flex justify-between gap-3 py-1.5">
                      <span>{st.from === st.to ? `${weekday(st.from)} ${dayMonth(st.from)}` : `From ${dayMonth(st.from)}`} · {st.place}</span>
                      <span className="text-right text-soft">{st.from === st.to ? `${to12h(st.start)} – ${to12h(st.end)}, one day` : daysLabel(st.days)}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : !stay && <p className="py-2.5 text-soft">Our next location will be announced soon.</p>}
          </section>
        )}
      </div>
    </AppShell>
  );
}

function MapLink({ q }: { q: string }) {
  return <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`} target="_blank" rel="noreferrer" className="flex-none font-semibold underline underline-offset-[3px]">Map</a>;
}
