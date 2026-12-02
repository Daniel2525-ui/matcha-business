export type Temp = "hot" | "iced";
export type Size = "S" | "M" | "L";
export type Milk = "fresh" | "oat" | "almond";
export type Sweetness = 0 | 25 | 50 | 75 | 100;
export type Category = "lattes" | "pure" | "seasonal";

export interface Drink { id: string; name: string; blurb: string; category: Category; basePrice: number; photo: string; temps: Temp[]; hasMilk: boolean }
export interface Topping { id: string; name: string; price: number }
export interface Product { id: string; name: string; blurb?: string; price: number; photo: string }
export interface DrinkChoice { temp: Temp; size: Size; milk?: Milk; sweetness: Sweetness; toppings: string[] }
export type BagLine =
  | { kind: "drink"; drinkId: string; choice: DrinkChoice; qty: number }
  | { kind: "product"; productId: string; qty: number };
export interface Area { id: string; name: string; km: number }
