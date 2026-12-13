// Datos del café. Edita este archivo para cambiar menú, precios y datos del local.
// Cafés: $5 / $8 / $10 según tamaño (confirmado). Pastries: precios del PDF, POR CONFIRMAR.

export const CAFE = {
  name: "Atmosfera Café",
  // PROVISIONAL: número de WhatsApp que recibe los pedidos (formato internacional, solo dígitos).
  whatsapp: "17870000000",
  // PROVISIONAL: dirección y horario.
  address: "Dirección por confirmar",
  hours: [
    ["Lunes a viernes", "Horario por confirmar"],
    ["Sábado y domingo", "Horario por confirmar"],
  ],
  prepMinutes: 15,
  currency: "USD",
};

// Tamaños de café: mismo precio para todas las bebidas.
export const SIZES = [
  { id: "small", label: "Pequeño", short: "P", price: 5 },
  { id: "medium", label: "Mediano", short: "M", price: 8 },
  { id: "large", label: "Grande", short: "G", price: 10 },
];

export const COFFEES = [
  {
    id: "alegria",
    name: "Alegría",
    drink: "Latte",
    meaning: "Happiness",
    description: "Espresso suave con leche cremosa. Para empezar el día con una sonrisa.",
  },
  {
    id: "paz",
    name: "Paz",
    drink: "Cappuccino",
    meaning: "Peace",
    description: "Espresso, leche y una capa generosa de espuma. Una pausa en tu día.",
  },
  {
    id: "productividad",
    name: "Productividad",
    drink: "Espresso",
    meaning: "Productivity",
    description: "Corto, intenso y directo. El impulso para lo que tienes pendiente.",
  },
  {
    id: "creatividad",
    name: "Creatividad",
    drink: "Cortado",
    meaning: "Creativity",
    description: "Espresso cortado con un toque de leche. Equilibrio para pensar en grande.",
  },
];

export const PASTRIES = [
  { id: "quesito", name: "Quesito", price: 10 },
  { id: "croissant", name: "Croissant", price: 10 },
  { id: "tostada", name: "Tostada", price: 15 },
  { id: "muffin", name: "Atmosfera Muffin", price: 15 },
];
