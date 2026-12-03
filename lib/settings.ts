// Placeholders until the owner confirms them.
export const SETTINGS = {
  prepMin: 15,
  gcashName: "Matcha Co.", // placeholder: the owner's GCash account name
  gcashNumber: "0917 000 0000", // placeholder
  slotMin: 15,
  slotCapacity: 4,
  deliveryKm: 5,
  deliveryFee: 60,
  deliveryCutoffMin: 30,
  shipFee: 120,
  cateringNoticeDays: 7,
  pickupWindowDays: 1, // customers order the same day, so pickup is today only
  firstOrderId: 1001,
} as const;
