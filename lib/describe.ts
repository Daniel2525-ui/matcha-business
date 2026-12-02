import { findDrink, findProduct, findTopping, SIZE_OZ } from "./catalog";
import type { BagLine } from "./types";

const SIZE_NAME = { S: "Small", M: "Medium", L: "Large" } as const;

export function lineName(line: BagLine): string {
  return line.kind === "drink" ? findDrink(line.drinkId)?.name ?? "Drink" : findProduct(line.productId)?.name ?? "Item";
}

/** "Iced, Medium 16 oz, oat, 50% sweet, cream foam" */
export function lineDetails(line: BagLine): string {
  if (line.kind === "product") return findProduct(line.productId)?.blurb ?? "";
  const c = line.choice;
  return [
    c.temp === "hot" ? "Hot" : "Iced",
    `${SIZE_NAME[c.size]} ${SIZE_OZ[c.size]} oz`,
    c.milk && `${c.milk} milk`,
    `${c.sweetness}% sweet`,
    ...c.toppings.map((t) => findTopping(t)?.name.toLowerCase()),
  ].filter(Boolean).join(", ");
}
