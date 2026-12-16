/**
 * ATMOSFÉRA — editable business settings.
 * Store details, taxes, fees, loyalty rules, promotions, radio and journal.
 * All of these are also editable at runtime from /admin.
 */
import type { Localized, Promotion, Reward, Store, Tier } from "../types";

const L = (en: string, es: string): Localized => ({ en, es });

const weekly = (open: string, close: string, sunday?: [string, string]) =>
  [0, 1, 2, 3, 4, 5, 6].map((day) => (day === 0 && sunday ? { day, open: sunday[0], close: sunday[1] } : { day, open, close }));

export const STORES: Store[] = [
  {
    id: "roma",
    name: "Roma Norte",
    address: "Calle Colima 142",
    city: "Ciudad de México",
    lat: 19.4185,
    lng: -99.1625,
    timezone: "America/Mexico_City",
    hours: weekly("07:00", "20:00", ["08:00", "18:00"]),
    capacityPerSlot: 14,
    basePrepMinutes: 6,
    acceptingOrders: true,
    phone: "+52 55 0000 0000",
  },
  {
    id: "condesa",
    name: "Condesa",
    address: "Av. Ámsterdam 88",
    city: "Ciudad de México",
    lat: 19.4112,
    lng: -99.1712,
    timezone: "America/Mexico_City",
    hours: weekly("07:30", "19:00", ["09:00", "17:00"]),
    capacityPerSlot: 10,
    basePrepMinutes: 7,
    acceptingOrders: true,
    phone: "+52 55 0000 0001",
  },
  {
    id: "polanco",
    name: "Polanco Studio",
    address: "Av. Presidente Masaryk 311",
    city: "Ciudad de México",
    lat: 19.4318,
    lng: -99.1958,
    timezone: "America/Mexico_City",
    hours: weekly("06:30", "21:00", ["08:00", "20:00"]),
    capacityPerSlot: 18,
    basePrepMinutes: 5,
    acceptingOrders: true,
    phone: "+52 55 0000 0002",
  },
];

export const COMMERCE = {
  currency: "USD",
  /** Sales tax rate applied to the subtotal after discounts. */
  taxRate: 0.0825,
  /** Flat service fee per order, in cents (0 to disable). */
  serviceFee: 0,
  /** Shipping for merchandise, in cents. */
  shippingFlat: 800,
  freeShippingOver: 15000,
  tipPresets: [0, 10, 15, 20],
  /** Points earned per whole dollar spent (before tier multiplier). */
  pointsPerDollar: 10,
  slotMinutes: 10,
  /** How far ahead customers can schedule, in hours. */
  scheduleWindowHours: 16,
  giftCardAmounts: [2500, 5000, 10000],
};

export const TIERS: Tier[] = [
  {
    id: "member",
    name: L("Member", "Miembro"),
    threshold: 0,
    multiplier: 1,
    perks: [L("10 points per dollar", "10 puntos por dólar"), L("Birthday drink", "Bebida de cumpleaños"), L("Order ahead", "Ordena con anticipación")],
  },
  {
    id: "inner-circle",
    name: L("Inner Circle", "Inner Circle"),
    threshold: 1500,
    multiplier: 1.25,
    perks: [L("1.25× points", "Puntos 1.25×"), L("Early access to merchandise", "Acceso anticipado a merch"), L("Seasonal tastings", "Catas de temporada")],
  },
  {
    id: "black",
    name: L("Black", "Black"),
    threshold: 5000,
    multiplier: 1.5,
    perks: [L("1.5× points", "Puntos 1.5×"), L("Members-only collections", "Colecciones exclusivas"), L("Free shipping, always", "Envío gratis siempre")],
  },
];

export const REWARDS: Reward[] = [
  { id: "r-extra", name: L("Complimentary extra", "Extra de cortesía"), description: L("Any syrup, foam or shot.", "Cualquier jarabe, espuma o shot."), points: 250, value: 125, active: true },
  { id: "r-pastry", name: L("Pastry of your choice", "Pan a tu elección"), description: L("Any item from the bakery.", "Cualquier pieza de panadería."), points: 600, value: 500, active: true },
  { id: "r-drink", name: L("Handcrafted drink", "Bebida de la casa"), description: L("Any drink, any size, any milk.", "Cualquier bebida, tamaño y leche."), points: 1000, value: 800, active: true },
  { id: "r-beans", name: L("Bag of beans", "Bolsa de café"), description: L("A 250 g bag from the current roast.", "Una bolsa de 250 g del tueste actual."), points: 2200, value: 2400, active: true },
];

export const PROMOTIONS: Promotion[] = [
  { code: "RITUAL10", description: L("10% off your order", "10% de descuento"), type: "percent", value: 10, minSubtotal: 0, active: true, appliesTo: "all" },
  { code: "WELCOME", description: L("$5 off your first order over $15", "$5 de descuento en pedidos de más de $15"), type: "amount", value: 500, minSubtotal: 1500, active: true, appliesTo: "all" },
  { code: "ATELIER", description: L("15% off merchandise", "15% en merch"), type: "percent", value: 15, minSubtotal: 0, active: true, appliesTo: "merch" },
];

export const RADIO = [
  {
    id: "morning",
    title: L("Morning Light", "Luz de mañana"),
    description: L("Soft piano, ambient guitar. The first hour of opening.", "Piano suave y guitarra ambiental. La primera hora del día."),
    duration: "2 h 14 min",
    spotify: "https://open.spotify.com/search/ambient%20piano%20morning",
    apple: "https://music.apple.com/us/search?term=ambient%20piano%20morning",
  },
  {
    id: "afternoon",
    title: L("Concrete & Oak", "Concreto y roble"),
    description: L("Downtempo, jazz-adjacent, the long middle of the day.", "Downtempo y jazz para la tarde larga."),
    duration: "3 h 02 min",
    spotify: "https://open.spotify.com/search/downtempo%20jazz",
    apple: "https://music.apple.com/us/search?term=downtempo%20jazz",
  },
  {
    id: "closing",
    title: L("Last Pour", "Último servicio"),
    description: L("Warm analog textures for closing time.", "Texturas análogas para el cierre."),
    duration: "1 h 48 min",
    spotify: "https://open.spotify.com/search/analog%20ambient",
    apple: "https://music.apple.com/us/search?term=analog%20ambient",
  },
];

export interface JournalEntry {
  slug: string;
  category: Localized;
  title: Localized;
  excerpt: Localized;
  body: Localized[];
  readMinutes: number;
  date: string;
  art: { kind: "beans-bag" | "latte" | "dripper" | "cup" | "tee" | "espresso"; tone: "bone" | "stone" | "taupe" | "graphite" | "white"; accent?: string };
}

export const JOURNAL: JournalEntry[] = [
  {
    slug: "huila-at-altitude",
    category: L("Origins", "Orígenes"),
    title: L("Huila, at altitude", "Huila, en las alturas"),
    excerpt: L("Two days at Finca El Mirador, where Pink Bourbon ripens slowly at 1,900 metres.", "Dos días en Finca El Mirador, donde el Pink Bourbon madura lento a 1,900 metros."),
    body: [
      L("The road up to El Mirador narrows long before you see the farm. Cloud sits in the valley until mid-morning, and the cherries ripen slowly — which is exactly the point.", "El camino a El Mirador se estrecha mucho antes de ver la finca. La niebla se queda en el valle hasta media mañana y las cerezas maduran lento, que es justo la idea."),
      L("Pink Bourbon is a fragile variety. Yields are low and the plants need attention, but in the cup it is unmistakable: red grape, rose hip, a long sweetness that lingers.", "El Pink Bourbon es una variedad frágil. Rinde poco y requiere cuidado, pero en taza es inconfundible: uva roja, escaramujo y un dulzor largo."),
      L("We roast it lightly, for filter, and serve it on our slow bar through the end of the season.", "Lo tostamos claro, para filtro, y lo servimos en nuestra barra lenta hasta el fin de temporada."),
    ],
    readMinutes: 4,
    date: "2026-11-28",
    art: { kind: "beans-bag", tone: "stone" },
  },
  {
    slug: "the-pour-over-ratio",
    category: L("Brewing", "Preparación"),
    title: L("One ratio, every morning", "Una proporción, cada mañana"),
    excerpt: L("1:16, water just off the boil, four slow pours. The whole method on a single page.", "1:16, agua recién hervida, cuatro vertidos lentos. Todo el método en una página."),
    body: [
      L("Start with 20 grams of coffee, ground like coarse sand, and 320 grams of water at 94°C.", "Empieza con 20 gramos de café, molido como arena gruesa, y 320 gramos de agua a 94°C."),
      L("Bloom with 50 grams for 40 seconds. Then pour in three even stages, finishing by 2:30. Let it drain. Total time should land near 3:15.", "Pre-infusiona con 50 gramos por 40 segundos. Luego vierte en tres etapas, terminando en 2:30. Tiempo total cerca de 3:15."),
    ],
    readMinutes: 3,
    date: "2026-11-12",
    art: { kind: "dripper", tone: "taupe", accent: "#F3F2EC" },
  },
  {
    slug: "behind-the-bar",
    category: L("Behind the scenes", "Detrás de la barra"),
    title: L("6:15 a.m., before the doors", "6:15 a.m., antes de abrir"),
    excerpt: L("Dialling in, laminating, sweeping the travertine. The quiet hour that makes the day.", "Calibrar, laminar, barrer el travertino. La hora silenciosa que hace el día."),
    body: [
      L("Every morning starts with the grinder. Twelve shots pulled, tasted and adjusted before the first guest arrives.", "Cada mañana empieza con el molino. Doce shots extraídos, probados y ajustados antes del primer cliente."),
      L("The croissants come out at 6:40. By seven, the room smells of butter and the doors open.", "Los croissants salen a las 6:40. A las siete, todo huele a mantequilla y abrimos."),
    ],
    readMinutes: 3,
    date: "2026-10-30",
    art: { kind: "espresso", tone: "graphite", accent: "#6B4A30" },
  },
  {
    slug: "atelier-collection",
    category: L("New collection", "Nueva colección"),
    title: L("The Atelier collection", "La colección Atelier"),
    excerpt: L("Heavy cotton, garment-dyed in bone, graphite and stone. Made to be lived in.", "Algodón pesado, teñido en hueso, grafito y piedra. Hecho para vivirse."),
    body: [
      L("We wanted pieces that feel like the shop: considered, warm, a little architectural.", "Queríamos prendas que se sintieran como la tienda: pensadas, cálidas, un poco arquitectónicas."),
      L("Every garment is cut in a boxy silhouette and dyed after sewing, so each one settles into its colour slightly differently.", "Cada prenda tiene corte boxy y se tiñe después de coserse, así que cada una toma el color de forma distinta."),
    ],
    readMinutes: 2,
    date: "2026-10-14",
    art: { kind: "tee", tone: "stone", accent: "#1F2321" },
  },
  {
    slug: "cupping-saturdays",
    category: L("Community", "Comunidad"),
    title: L("Cupping, Saturdays at nine", "Catas, sábados a las nueve"),
    excerpt: L("Open to everyone, free for members. Taste three origins side by side.", "Abierto para todos, gratis para miembros. Prueba tres orígenes lado a lado."),
    body: [L("Join us at Roma Norte every Saturday at 9:00. Twelve seats, first come first served.", "Te esperamos en Roma Norte cada sábado a las 9:00. Doce lugares, por orden de llegada.")],
    readMinutes: 1,
    date: "2026-09-20",
    art: { kind: "cup", tone: "bone", accent: "#ECE7DC" },
  },
];

export const FEATURED_ORIGIN = {
  name: "Finca El Mirador",
  region: "Huila, Colombia",
  altitude: "1,900 m",
  variety: "Pink Bourbon",
  process: L("Washed", "Lavado"),
  notes: L("Red grape · Rose hip · Panela", "Uva roja · Escaramujo · Panela"),
  journalSlug: "huila-at-altitude",
};
