import type { Drink, DrinkChoice, Milk, Product, Size, Sweetness, Topping } from "./types";

const img = (id: string) => `https://images.unsplash.com/photo-${id}?w=800&q=70&auto=format&fit=crop`;

export const DRINKS: Drink[] = [
  { id: "classic-latte", name: "Classic Matcha Latte", blurb: "Ceremonial grade, hot or iced", category: "lattes", basePrice: 150, photo: img("1749280447307-31a68eb38673"), temps: ["hot", "iced"], hasMilk: true },
  { id: "strawberry", name: "Strawberry Matcha", blurb: "House strawberry purée, iced only", category: "lattes", basePrice: 180, photo: img("1785711571852-8edfd71e92ef"), temps: ["iced"], hasMilk: true },
  { id: "vanilla-latte", name: "Vanilla Matcha Latte", blurb: "Vanilla syrup, hot or iced", category: "lattes", basePrice: 170, photo: img("1766426910014-63a302fa137e"), temps: ["hot", "iced"], hasMilk: true },
  { id: "usucha", name: "Usucha", blurb: "Whisked matcha and water, nothing else", category: "pure", basePrice: 120, photo: img("1589698272390-0501a07619bb"), temps: ["hot", "iced"], hasMilk: false },
  { id: "matcha-tonic", name: "Matcha Tonic", blurb: "Matcha over tonic and citrus", category: "pure", basePrice: 160, photo: img("1717398804998-ad2d48822518"), temps: ["iced"], hasMilk: false },
  { id: "coconut-cloud", name: "Coconut Cloud", blurb: "Coconut cream and matcha, iced", category: "seasonal", basePrice: 190, photo: img("1631308491952-040f80133535"), temps: ["iced"], hasMilk: true },
];

export const TOPPINGS: Topping[] = [
  { id: "cream-foam", name: "Cream foam", price: 25 },
  { id: "boba", name: "Boba", price: 20 },
  { id: "red-bean", name: "Red bean", price: 20 },
  { id: "mochi", name: "Mochi", price: 20 },
];

export const PRODUCTS: Product[] = [
  // Matcha powder only; prices are placeholders until the owner confirms them.
  { id: "ceremonial-30", name: "Ceremonial, 30 g", blurb: "For drinking: whisk with water", price: 450, photo: img("1704079698754-5e621edb610b") },
  { id: "ceremonial-100", name: "Ceremonial, 100 g", blurb: "For drinking: whisk with water", price: 1350, photo: img("1704079698754-5e621edb610b") },
  { id: "culinary-100", name: "Culinary, 100 g", blurb: "For lattes and baking", price: 380, photo: img("1708573106073-e27e43ec7fda") },
  { id: "culinary-250", name: "Culinary, 250 g", blurb: "For lattes and baking", price: 850, photo: img("1708573106073-e27e43ec7fda") },
];

// Suggestions while typing; any barangay name is accepted. Check against the PSA list of all 86 before launch.
export const BARANGAYS = [
  "Agao Poblacion", "Ambago", "Ampayon", "Baan KM 3", "Baan Riverside Poblacion", "Bading Poblacion", "Bancasi",
  "Buhangin Poblacion", "Dagohoy Poblacion", "Diego Silang Poblacion", "Doongan", "Golden Ribbon Poblacion",
  "Holy Redeemer Poblacion", "Humabon Poblacion", "Imadejas Poblacion", "J.P. Rizal", "Langihan Poblacion",
  "Lapu-Lapu Poblacion", "Leon Kilat Poblacion", "Libertad", "Limaha Poblacion", "Mahogany Poblacion",
  "New Society Village Poblacion", "Obrero Poblacion", "Port Poyohon Poblacion", "Rajah Soliman Poblacion",
  "San Ignacio Poblacion", "Sikatuna Poblacion", "Silongan Poblacion", "Tandang Sora", "Urduja Poblacion", "Villa Kananga",
];

export const SIZE_PRICE: Record<Size, number> = { S: 0, M: 20, L: 40 };
export const SIZE_OZ: Record<Size, number> = { S: 12, M: 16, L: 22 };
export const MILK_PRICE: Record<Milk, number> = { fresh: 0, oat: 20, almond: 20 };
export const SWEETNESS: Sweetness[] = [0, 25, 50, 75, 100];

export const findDrink = (id: string) => DRINKS.find((d) => d.id === id);
export const findProduct = (id: string) => PRODUCTS.find((p) => p.id === id);
export const findTopping = (id: string) => TOPPINGS.find((t) => t.id === id);

export function defaultChoice(drink: Drink): DrinkChoice {
  return { temp: drink.temps[0], size: "M", milk: drink.hasMilk ? "fresh" : undefined, sweetness: 50, toppings: [] };
}
