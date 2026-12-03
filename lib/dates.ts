const pad = (n: number) => String(n).padStart(2, "0");

export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const keyToDate = (key: string) => { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (key: string, n: number) => { const d = keyToDate(key); d.setDate(d.getDate() + n); return dateKey(d); };
export const parseHM = (hm: string) => { const [h, m] = hm.split(":").map(Number); return h * 60 + m; };
export const formatHM = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
export const nowMinutes = (d: Date) => d.getHours() * 60 + d.getMinutes();

/** "11:30" → "11:30 AM" */
export function to12h(hm: string) {
  const m = parseHM(hm), h = Math.floor(m / 60);
  return `${((h + 11) % 12) + 1}:${pad(m % 60)} ${h < 12 ? "AM" : "PM"}`;
}
export const weekday = (key: string, style: "short" | "long" = "short") => keyToDate(key).toLocaleDateString("en-US", { weekday: style });
export const dayMonth = (key: string) => keyToDate(key).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** A Date whose local fields read Philippine wall time, whatever zone the server runs in (Vercel runs in UTC). */
export function manilaNow(at: Date = new Date()): Date {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
  }).formatToParts(at).map((x) => [x.type, Number(x.value)]));
  return new Date(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}
