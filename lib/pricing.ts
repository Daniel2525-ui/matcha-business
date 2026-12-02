import { findDrink, findProduct, findTopping, MILK_PRICE, SIZE_PRICE } from "./catalog";
import type { BagLine } from "./types";

export function lineKey(line: BagLine): string {
  if (line.kind === "product") return `p:${line.productId}`;
  const c = line.choice;
  return `d:${line.drinkId}:${c.temp}:${c.size}:${c.milk ?? "-"}:${c.sweetness}:${[...c.toppings].sort().join(",")}`;
}

export function linePrice(line: BagLine): number {
  if (line.kind === "product") return (findProduct(line.productId)?.price ?? 0) * line.qty;
  const c = line.choice;
  const unit = (findDrink(line.drinkId)?.basePrice ?? 0) + SIZE_PRICE[c.size] + (c.milk ? MILK_PRICE[c.milk] : 0)
    + c.toppings.reduce((sum, id) => sum + (findTopping(id)?.price ?? 0), 0);
  return unit * line.qty;
}

export const bagSubtotal = (bag: BagLine[]) => bag.reduce((sum, l) => sum + linePrice(l), 0);
export const bagHasDrinks = (bag: BagLine[]) => bag.some((l) => l.kind === "drink");

export function unavailableLines(bag: BagLine[], soldOut: string[]): number[] {
  const out = new Set(soldOut);
  return bag.flatMap((l, i) => {
    const ids = l.kind === "product" ? [l.productId] : [l.drinkId, ...l.choice.toppings];
    return ids.some((id) => out.has(id)) ? [i] : [];
  });
}
