import { CAFE, SIZES, COFFEES, PASTRIES } from "./data.js";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const money = (n) => "$" + (Number.isInteger(n) ? n : n.toFixed(2));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const sizeById = Object.fromEntries(SIZES.map((s) => [s.id, s]));
const minPrice = Math.min(...SIZES.map((s) => s.price));

/* ---------------- Estado del pedido ---------------- */
const STORE_KEY = "atmosfera-bag-v1";
let bag = load();

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "[]");
    return Array.isArray(raw) ? raw.filter((l) => findProduct(l) && l.qty > 0) : [];
  } catch {
    return [];
  }
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(bag)); } catch {}
}
function findProduct(line) {
  if (line.type === "coffee") return COFFEES.find((c) => c.id === line.id) && sizeById[line.size];
  return PASTRIES.find((p) => p.id === line.id);
}
function describe(line) {
  if (line.type === "coffee") {
    const c = COFFEES.find((x) => x.id === line.id);
    const s = sizeById[line.size];
    return { title: `${c.name} · ${c.drink}`, meta: s.label, unit: s.price };
  }
  const p = PASTRIES.find((x) => x.id === line.id);
  return { title: p.name, meta: "Pastry", unit: p.price };
}
const keyOf = (l) => `${l.type}:${l.id}:${l.size || ""}`;
const count = () => bag.reduce((n, l) => n + l.qty, 0);
const total = () => bag.reduce((n, l) => n + l.qty * describe(l).unit, 0);

function add(line) {
  const existing = bag.find((l) => keyOf(l) === keyOf(line));
  if (existing) existing.qty += 1;
  else bag.push({ ...line, qty: 1 });
  save();
  renderBag(true);
}
function changeQty(key, delta) {
  const line = bag.find((l) => keyOf(l) === key);
  if (!line) return;
  line.qty += delta;
  if (line.qty <= 0) bag = bag.filter((l) => l !== line);
  save();
  renderBag();
}

/* ---------------- Menú ---------------- */
function renderMenu() {
  $("[data-coffees]").innerHTML = COFFEES.map((c) => `
    <li class="drink${c.image ? " has-shot" : ""}">
      ${c.image ? `<figure class="drink-shot"><img src="${esc(c.image)}" alt="${esc(c.imageAlt || `${c.name}, ${c.drink}`)}" width="800" height="1000" loading="lazy" decoding="async" /></figure>` : ""}
      <div class="drink-body">
      <div class="drink-head">
        <h3><span class="drink-name">${esc(c.name)}</span> <span class="drink-kind">"${esc(c.drink)}"</span></h3>
        <span class="drink-leader" aria-hidden="true"></span>
        <span class="price" data-price-for="${c.id}">${money(minPrice)}</span>
      </div>
      <p class="drink-meaning"><em>${esc(c.meaning)}</em>${esc(c.description)}</p>
      <div class="drink-actions">
        <fieldset class="size-pick">
          <legend>Tamaño de ${esc(c.name)}</legend>
          ${SIZES.map((s, i) => `
            <label title="${esc(s.label)}">
              <input type="radio" name="size-${c.id}" value="${s.id}" ${i === 0 ? "checked" : ""} aria-label="${esc(s.label)}, ${money(s.price)}" />
              <span aria-hidden="true">${esc(s.short)}</span>
            </label>`).join("")}
        </fieldset>
        <button class="add-btn" type="button" data-add-coffee="${c.id}" aria-label="Agregar ${esc(c.name)}">Agregar</button>
      </div>
      </div>
    </li>`).join("");

  $("[data-pastries]").innerHTML = PASTRIES.map((p) => `
    <li>
      <span class="name">${esc(p.name)}</span>
      <span class="leader" aria-hidden="true"></span>
      <span class="price">${money(p.price)}</span>
      <button class="add-btn" type="button" data-add-pastry="${p.id}" aria-label="Agregar ${esc(p.name)}">+</button>
    </li>`).join("");

  $("[data-size-list]").innerHTML = SIZES.map((s) => `
    <li><span class="name">${esc(s.label)}</span><span class="leader" aria-hidden="true"></span><span class="price">${money(s.price)}</span></li>`).join("");

  document.addEventListener("change", (e) => {
    const m = e.target.name && e.target.name.match(/^size-(.+)$/);
    if (m) $(`[data-price-for="${m[1]}"]`).textContent = money(sizeById[e.target.value].price);
  });

  document.addEventListener("click", (e) => {
    const cBtn = e.target.closest("[data-add-coffee]");
    const pBtn = e.target.closest("[data-add-pastry]");
    if (cBtn) {
      const id = cBtn.dataset.addCoffee;
      const size = $(`input[name="size-${id}"]:checked`).value;
      add({ type: "coffee", id, size });
      flash(cBtn);
    } else if (pBtn) {
      add({ type: "pastry", id: pBtn.dataset.addPastry });
      flash(pBtn);
    }
  });
}
function flash(btn) {
  const original = btn.dataset.label || (btn.dataset.label = btn.textContent);
  btn.classList.add("added");
  btn.textContent = original === "+" ? "✓" : "Agregado ✓";
  clearTimeout(btn._t);
  btn._t = setTimeout(() => { btn.classList.remove("added"); btn.textContent = original; }, 1100);
}

/* ---------------- Panel del pedido ---------------- */
const bagEl = $("[data-bag]");
const scrim = $("[data-scrim]");
const form = $("[data-checkout]");
let lastFocus = null;

function renderBag(bump = false) {
  const n = count();
  $$("[data-bag-count], [data-bag-count-2]").forEach((el) => {
    el.textContent = n;
    if (bump && el.matches("[data-bag-count]")) {
      el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump");
    }
  });
  $("[data-bag-total]").textContent = money(total());
  $("[data-bag-total-mini]").textContent = money(total());
  $(".mobile-bag").hidden = n === 0;

  $("[data-bag-items]").innerHTML = bag.map((l) => {
    const d = describe(l);
    const k = keyOf(l);
    return `
      <li class="bag-item">
        <span class="title">${esc(d.title)}</span>
        <span class="line-price">${money(d.unit * l.qty)}</span>
        <span class="meta">${esc(d.meta)} · ${money(d.unit)} c/u</span>
        <span class="qty">
          <button type="button" data-qty="${k}" data-delta="-1" aria-label="Quitar uno de ${esc(d.title)}">−</button>
          <span>${l.qty}</span>
          <button type="button" data-qty="${k}" data-delta="1" aria-label="Añadir uno de ${esc(d.title)}">+</button>
        </span>
      </li>`;
  }).join("");
  $("[data-bag-empty]").hidden = n > 0;
  form.hidden = n === 0;
}

function openBag() {
  lastFocus = document.activeElement;
  scrim.hidden = false;
  bagEl.hidden = false;
  document.body.style.overflow = "hidden";
  fillTimes();
  $("[data-close-bag]").focus();
}
function closeBag() {
  scrim.hidden = true;
  bagEl.hidden = true;
  document.body.style.overflow = "";
  if (lastFocus) lastFocus.focus();
}

$$("[data-open-bag]").forEach((b) => b.addEventListener("click", openBag));
$("[data-close-bag]").addEventListener("click", closeBag);
scrim.addEventListener("click", closeBag);
document.addEventListener("keydown", (e) => {
  if (bagEl.hidden) return;
  if (e.key === "Escape") closeBag();
  if (e.key === "Tab") {
    const f = $$("button, a[href], input, select, textarea", bagEl).filter((el) => !el.closest("[hidden]") && !el.disabled);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});
bagEl.addEventListener("click", (e) => {
  const q = e.target.closest("[data-qty]");
  if (q) changeQty(q.dataset.qty, Number(q.dataset.delta));
});

/* Horas de recogida: lo antes posible, o cada 15 min durante las próximas 3 horas. */
function fillTimes() {
  const sel = $("[data-time-select]");
  const prev = sel.value;
  const opts = [`<option value="asap">Lo antes posible (~${CAFE.prepMinutes} min)</option>`];
  const t = new Date(Date.now() + CAFE.prepMinutes * 60000);
  t.setSeconds(0, 0);
  t.setMinutes(Math.ceil(t.getMinutes() / 15) * 15);
  for (let i = 0; i < 12; i++) {
    const label = t.toLocaleTimeString("es", { hour: "numeric", minute: "2-digit" });
    opts.push(`<option value="${label}">Hoy a las ${label}</option>`);
    t.setMinutes(t.getMinutes() + 15);
  }
  sel.innerHTML = opts.join("");
  if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
}

/* ---------------- Enviar pedido ---------------- */
function orderCode() {
  const chars = "ACDEFGHJKMNPQRTUVWXY34679";
  let s = "";
  for (let i = 0; i < 4; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return "ATM-" + s;
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const data = new FormData(form);
  const name = String(data.get("name") || "").trim();
  const phone = String(data.get("phone") || "").trim();
  const err = $("[data-form-error]");
  form.elements.name.setAttribute("aria-invalid", String(!name));
  const phoneOk = phone.replace(/\D/g, "").length >= 7;
  form.elements.phone.setAttribute("aria-invalid", String(!phoneOk));
  if (!name || !phoneOk) {
    err.textContent = !name ? "Escribe el nombre para el pedido." : "Escribe un teléfono válido.";
    (!name ? form.elements.name : form.elements.phone).focus();
    return;
  }
  err.textContent = "";

  const code = orderCode();
  const time = data.get("time") === "asap" ? `lo antes posible (~${CAFE.prepMinutes} min)` : `hoy a las ${data.get("time")}`;
  const notes = String(data.get("notes") || "").trim();
  const lines = bag.map((l) => {
    const d = describe(l);
    return `• ${l.qty} × ${d.title} (${d.meta}) — ${money(d.unit * l.qty)}`;
  });
  const message = [
    `Pedido para recoger ${code}`,
    `Nombre: ${name}`,
    `Teléfono: ${phone}`,
    `Recoge: ${time}`,
    "",
    ...lines,
    "",
    `Total: ${money(total())} (pago en tienda)`,
    notes ? `Notas: ${notes}` : "",
  ].filter((x, i, a) => x !== "" || a[i - 1] !== "").join("\n").trim();

  const url = `https://wa.me/${CAFE.whatsapp}?text=${encodeURIComponent(message)}`;
  window.open(url, "_blank", "noopener");

  $("[data-order-code]").textContent = code;
  $("[data-done-msg]").textContent = `Te esperamos ${time}. Di tu nombre en la barra y paga al recoger: ${money(total())}.`;
  $("[data-wa-link]").href = url;
  $("[data-bag-body]").hidden = true;
  $("[data-bag-done]").hidden = false;
  bag = [];
  save();
  renderBag();
  form.reset();
});

$("[data-new-order]").addEventListener("click", () => {
  $("[data-bag-done]").hidden = true;
  $("[data-bag-body]").hidden = false;
  closeBag();
  document.getElementById("menu").scrollIntoView();
});

/* ---------------- Datos del local ---------------- */
$("[data-address]").textContent = CAFE.address;
$("[data-hours]").innerHTML = CAFE.hours.map(([d, h]) => `<dt>${esc(d)}</dt><dd>${esc(h)}</dd>`).join("");
$("[data-year]").textContent = new Date().getFullYear();

renderMenu();
renderBag();

/* Barra superior sólida al bajar */
const topbar = $(".topbar");
const onScroll = () => topbar.classList.toggle("scrolled", window.scrollY > 40);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

/* Aparición suave de secciones */
const reveals = $$(".reveal");
if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { rootMargin: "0px 0px -8% 0px" });
  reveals.forEach((el) => io.observe(el));
} else {
  reveals.forEach((el) => el.classList.add("in"));
}
