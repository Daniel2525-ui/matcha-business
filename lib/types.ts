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

export interface Stop { id: string; date: string; place: string; start: string; end: string; visibility: "public" | "private"; isToday?: boolean; requestId?: string }
export type Fulfilment =
  | { mode: "pickup"; stopId: string; slot?: string }
  | { mode: "delivery"; areaId: string; address: string; note?: string }
  | { mode: "ship"; address: string };
export type Payment = "at_pickup" | "cod" | "ewallet";
export type OrderStatus = "new" | "making" | "packed" | "ready" | "out" | "delivered" | "picked_up" | "shipped" | "cancelled";
export interface Order { id: number; createdAt: string; lines: BagLine[]; fulfilment: Fulfilment; name: string; phone: string; payment: Payment; subtotal: number; fee: number; total: number; status: OrderStatus }
export interface CateringRequest { id: string; createdAt: string; date: string; start: string; hours: number; venue: string; guests: number; payer: "guests" | "host"; name: string; phone: string; notes?: string; status: "pending" | "accepted" | "declined" }
