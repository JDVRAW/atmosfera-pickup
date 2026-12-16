export type Locale = "en" | "es";
export type Localized = { en: string; es: string };

export type CoffeeCategory =
  | "signature"
  | "espresso"
  | "iced"
  | "matcha"
  | "non-coffee"
  | "bakery"
  | "beans";

export type MerchCategory =
  | "tees"
  | "hoodies"
  | "caps"
  | "totes"
  | "ceramics"
  | "tumblers"
  | "beans"
  | "brewing"
  | "limited";

export type Dietary = "vegan" | "dairy-free" | "gluten-free" | "caffeine-free" | "contains-nuts";

/** Customisation groups a drink can expose. Only listed groups are shown. */
export type ModifierGroupId =
  | "temperature"
  | "size"
  | "milk"
  | "espresso"
  | "sweetness"
  | "extras"
  | "ice";

export interface ModifierOption {
  id: string;
  label: Localized;
  /** Extra cost in cents. */
  price: number;
}

export interface ModifierGroup {
  id: ModifierGroupId;
  label: Localized;
  /** "single" = choose one; "multi" = choose any. */
  type: "single" | "multi";
  options: ModifierOption[];
}

/** Visual art direction for generated product stills (used until real photography is supplied). */
export type ArtKind =
  | "latte"
  | "iced"
  | "espresso"
  | "matcha"
  | "matcha-iced"
  | "croissant"
  | "beans-bag"
  | "tee"
  | "hoodie"
  | "cap"
  | "tote"
  | "cup"
  | "tumbler"
  | "dripper"
  | "tonic";

export interface Art {
  kind: ArtKind;
  /** Base tone of the scene (one of the brand neutrals). */
  tone: "bone" | "stone" | "taupe" | "graphite" | "white";
  /** Optional accent for the liquid / garment. */
  accent?: string;
  /** Real photography URL. When present it replaces the generated still. */
  photo?: string;
}

export interface CoffeeProduct {
  id: string;
  slug: string;
  kind: "coffee";
  category: CoffeeCategory;
  name: Localized;
  description: Localized;
  notes: Localized;
  /** Base price in cents for the default size. */
  price: number;
  /** Groups shown on the customisation screen, in order. */
  modifiers: ModifierGroupId[];
  /** Default selections. */
  defaults: Partial<Record<ModifierGroupId, string>>;
  /** Restrict options inside a group (e.g. bakery has no milk). */
  allowedOptions?: Partial<Record<ModifierGroupId, string[]>>;
  dietary: Dietary[];
  prepMinutes: number;
  available: boolean;
  seasonal?: boolean;
  featured?: boolean;
  isNew?: boolean;
  art: Art;
}

export interface MerchVariant {
  sku: string;
  color: string;
  size: string;
  stock: number;
}

export interface MerchProduct {
  id: string;
  slug: string;
  kind: "merch";
  category: MerchCategory;
  name: Localized;
  description: Localized;
  material: Localized;
  care: Localized;
  price: number;
  colors: { id: string; label: Localized; swatch: string }[];
  sizes: string[];
  sizeGuide?: { size: string; chest: string; length: string }[];
  variants: MerchVariant[];
  gallery: Art[];
  isNew?: boolean;
  limited?: boolean;
  membersOnly?: boolean;
  available: boolean;
}

export type Product = CoffeeProduct | MerchProduct;

export interface StoreHours {
  /** 0 = Sunday. Times in "HH:MM" 24h, store local time. */
  day: number;
  open: string;
  close: string;
  closed?: boolean;
}

export interface Store {
  id: string;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  timezone: string;
  hours: StoreHours[];
  /** Max drinks the bar can hand off per 10-minute slot. */
  capacityPerSlot: number;
  /** Base preparation time added to every order. */
  basePrepMinutes: number;
  acceptingOrders: boolean;
  phone: string;
}

/* ─────────── Cart ─────────── */

export interface CoffeeLine {
  lineId: string;
  kind: "coffee";
  productId: string;
  selections: Partial<Record<ModifierGroupId, string | string[]>>;
  instructions?: string;
  quantity: number;
}

export interface MerchLine {
  lineId: string;
  kind: "merch";
  productId: string;
  sku: string;
  quantity: number;
  /** Merchandise can be picked up in store or shipped. */
  fulfillment: "pickup" | "ship";
}

export interface GiftCardLine {
  lineId: string;
  kind: "giftcard";
  amount: number;
  recipientName: string;
  recipientEmail: string;
  message?: string;
  quantity: 1;
}

export type CartLine = CoffeeLine | MerchLine | GiftCardLine;

/* ─────────── Orders ─────────── */

export type OrderStatus = "pending_payment" | "received" | "preparing" | "ready" | "completed" | "cancelled" | "refunded";

export interface PricedLine {
  lineId: string;
  kind: CartLine["kind"];
  productId?: string;
  name: Localized;
  detail: string[];
  unitPrice: number;
  quantity: number;
  total: number;
  fulfillment: "pickup" | "ship" | "digital";
  sku?: string;
  selections?: CoffeeLine["selections"];
  instructions?: string;
}

export interface Totals {
  subtotal: number;
  discount: number;
  rewards: number;
  shipping: number;
  serviceFee: number;
  tax: number;
  tip: number;
  total: number;
}

export interface ShippingAddress {
  name: string;
  line1: string;
  line2?: string;
  city: string;
  region: string;
  postal: string;
  country: string;
}

export interface Order {
  id: string;
  number: string;
  createdAt: string;
  updatedAt: string;
  status: OrderStatus;
  storeId: string;
  pickupAt: string;
  asap: boolean;
  customer: { id?: string; name: string; email: string; phone?: string; guest: boolean };
  lines: PricedLine[];
  totals: Totals;
  shipping?: ShippingAddress;
  promoCode?: string;
  rewardId?: string;
  payment: { provider: "stripe" | "sandbox"; intentId: string; method: string; status: "requires_payment" | "succeeded" | "refunded" | "failed" };
  pickupCode: string;
  giftCardApplied?: { code: string; amount: number };
  /** False for orders with nothing to collect in store (shipping / digital only). */
  hasPickup: boolean;
  locale: Locale;
  history: { status: OrderStatus; at: string; by?: string }[];
  pointsEarned: number;
}

/* ─────────── Rewards ─────────── */

export interface Tier {
  id: "member" | "inner-circle" | "black";
  name: Localized;
  threshold: number;
  perks: Localized[];
  multiplier: number;
}

export interface Reward {
  id: string;
  name: Localized;
  description: Localized;
  points: number;
  /** Value in cents applied as discount at checkout. */
  value: number;
  active: boolean;
}

export interface Promotion {
  code: string;
  description: Localized;
  type: "percent" | "amount";
  value: number;
  minSubtotal: number;
  active: boolean;
  appliesTo: "all" | "coffee" | "merch";
}

/* ─────────── Users ─────────── */

export type Role = "customer" | "barista" | "manager" | "owner";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  memberNumber: string;
  points: number;
  lifetimePoints: number;
  birthday?: string;
  storeIds?: string[];
  createdAt: string;
}

export interface GiftCard {
  code: string;
  initial: number;
  balance: number;
  recipientName: string;
  recipientEmail: string;
  message?: string;
  purchasedBy?: string;
  orderId?: string;
  createdAt: string;
}

export interface StoredUser extends User {
  passwordHash: string;
}

export interface Settings {
  currency: string;
  taxRate: number;
  serviceFee: number;
  shippingFlat: number;
  freeShippingOver: number;
  tipPresets: number[];
  pointsPerDollar: number;
  slotMinutes: number;
  scheduleWindowHours: number;
  giftCardAmounts: number[];
  lowStockThreshold: number;
}
