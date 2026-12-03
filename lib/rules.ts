import { addDays, dateKey, nowMinutes, parseHM, to12h } from "./dates";
import { bagHasDrinks } from "./pricing";
import { todayStop } from "./schedule";
import { SETTINGS } from "./settings";
import type { Order, OrderStatus, Stop } from "./types";

export function deliveryStatus(stops: Stop[], now: Date): { ok: true; stop: Stop } | { ok: false; reason: string } {
  const stop = todayStop(stops, now);
  if (!stop) return { ok: false, reason: "We're not out today, so delivery is off." };
  const t = nowMinutes(now);
  if (t < parseHM(stop.start)) return { ok: false, reason: `Delivery starts when we open at ${to12h(stop.start)}.` };
  if (t >= parseHM(stop.end) - SETTINGS.deliveryCutoffMin) return { ok: false, reason: "Delivery has closed for today." };
  return { ok: true, stop };
}


export function isCateringDateOpen(date: string, now: Date, stops: Stop[]): boolean {
  if (date < addDays(dateKey(now), SETTINGS.cateringNoticeDays)) return false;
  return !stops.some((s) => s.visibility === "private" && s.date === date);
}

export function statusFlow(order: Pick<Order, "fulfilment" | "lines">): OrderStatus[] {
  switch (order.fulfilment.mode) {
    case "delivery": return ["new", "making", "out", "delivered"];
    case "ship": return ["new", "packed", "shipped"];
    case "pickup": return bagHasDrinks(order.lines) ? ["new", "making", "ready", "picked_up"] : ["new", "packed", "picked_up"];
  }
}

export function nextStatus(order: Order): OrderStatus | null {
  const flow = statusFlow(order);
  const i = flow.indexOf(order.status);
  return i < 0 || i === flow.length - 1 ? null : flow[i + 1];
}

export const canCancel = (order: Order) => order.status === "new";
export const isFinished = (order: Order) => order.status === "cancelled" || nextStatus(order) === null;

export const STATUS_LABEL: Record<OrderStatus, string> = {
  new: "Received", making: "Making", packed: "Packed", ready: "Ready for pickup", out: "Out for delivery",
  delivered: "Delivered", picked_up: "Picked up", shipped: "Shipped", cancelled: "Cancelled",
};

export const ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  making: "Start making", packed: "Mark as packed", ready: "Mark as ready", out: "Handed to rider",
  delivered: "Mark as delivered", picked_up: "Mark as picked up", shipped: "Mark as shipped",
};
