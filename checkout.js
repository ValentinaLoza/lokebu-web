/* Checkout LOKEBU. Precios y envío salen de tienda-config.js (los mismos que usa el servidor). */
const C = window.LOKEBU;
const PEDIDOS_URL = "/api/pedidos";

const form = document.getElementById("checkout-form");
const fmt = (n) => "$" + Number(n).toLocaleString("es-AR");
const $ = (id) => document.getElementById(id);

const marcado = (name) => (form.querySelector(`input[name="${name}"]:checked`) || {}).value || "";
const esEnvio = () => marcado("entrega") === "envio";
const esRetiro = () => !!C.retiros[marcado("entrega")];
const productoActual = () => C.productos[marcado("producto")];

function envioActual() {
  if (!esEnvio()) return null;
  const cp = form.cp.value.trim();
  const prov = form.provincia.value;
  if (!prov || !/^\d{4}$/.test(cp)) return null;
  const costo = C.costoEnvio(prov, cp);
  if (costo && C.tieneEnvioGratis(marcado("producto"))) return { ...costo, precio: 0, gratis: true };
  return costo;
}

/* ---------- Variante: en el pack se puede elegir 2 iguales o 1 iPhone + 1 Android ---------- */
function actualizarVariantes() {
  const pack = marcado("producto") === "2";
  form.querySelectorAll('input[name="variante"] + span b[data-unidad]').forEach((b) => {
    b.textContent = pack ? b.dataset.pack : b.dataset.unidad;
  });
  $("opt-mixto").hidden = !pack;
  const mixto = form.querySelector('input[name="variante"][value="Mixto"]');
  if (!pack && mixto.checked) mixto.checked = false;
  $("variante-hint").textContent = pack
    ? "¿Para qué celulares son? Podés pedir las 2 iguales o 1 para iPhone y 1 para Android."
    : "Elegí la variante que corresponde a tu celular. Si tenés dudas, escribinos antes de pagar.";
}

/* ---------- Código de descuento ---------- */
let cuponAplicado = null;
function leerCuponGuardado() {
  try { return localStorage.getItem("lokebu_cupon") || ""; } catch { return ""; }
}
function guardarCupon(c) {
  try { c ? localStorage.setItem("lokebu_cupon", c) : localStorage.removeItem("lokebu_cupon"); } catch {}
}
function aplicarCupon(codigo, silencioso) {
  const estado = $("cupon-estado");
  const c = C.cupon(codigo);
  if (!codigo.trim()) {
    cuponAplicado = null; guardarCupon(""); estado.textContent = ""; estado.className = "hint";
  } else if (c) {
    cuponAplicado = c; guardarCupon(c.codigo);
    $("cupon").value = c.codigo;
    estado.textContent = `✓ ${c.nombre}: ${c.porcentaje}% off en el producto.`;
    estado.className = "hint ok";
  } else {
    cuponAplicado = null; guardarCupon("");
    if (!silencioso) { estado.textContent = "Ese código no es válido."; estado.className = "hint error"; }
  }
  updateSummary();
}

/* ---------- Resumen ---------- */
function updateSummary() {
  actualizarVariantes();
  const p = productoActual();
  form.querySelector(".address").hidden = !esEnvio();

  // Efectivo solo con retiro en persona.
  const efectivo = form.querySelector('input[name="pago"][value="efectivo"]');
  efectivo.disabled = esEnvio();
  $("opt-efectivo").classList.toggle("is-disabled", esEnvio());
  if (esEnvio() && efectivo.checked) efectivo.checked = false;

  const envio = envioActual();
  const status = $("envio-status");
  if (esEnvio()) {
    if (envio) status.textContent = `${C.envio.nombre} · ${C.envio.plazo} · ${envio.gratis ? "¡Gratis con el pack x2!" : fmt(envio.precio)}`;
    else if (form.cp.value || form.provincia.value) status.textContent = "Completá provincia y código postal (4 dígitos) para calcular el envío.";
    else status.textContent = "";
  }

  // Texto del botón según la forma de pago.
  const pago = marcado("pago");
  $("submit-btn").textContent = pago === "mercadopago" ? "Ir a pagar con Mercado Pago" : "Confirmar pedido";
  $("submit-note").textContent =
    pago === "mercadopago"
      ? "Te llevamos al sitio seguro de Mercado Pago para completar el pago."
      : "Tu pedido queda reservado hasta que se acredite el pago.";

  if (!p) {
    $("sum-producto").textContent = "Elegí un producto";
    $("sum-precio").textContent = "—";
    $("sum-envio").textContent = "—";
    $("sum-total").textContent = "—";
    return;
  }
  $("sum-producto").textContent = p.nombre;
  $("sum-precio").textContent = fmt(p.precio);
  const desc = cuponAplicado ? C.descuento(p.precio, cuponAplicado.codigo) : 0;
  $("sum-desc-linea").hidden = !desc;
  if (desc) {
    $("sum-desc-nombre").textContent = `${cuponAplicado.nombre} (${cuponAplicado.porcentaje}%)`;
    $("sum-desc").textContent = "−" + fmt(desc);
  }
  const neto = p.precio - desc;

  if (esRetiro()) {
    $("sum-envio").textContent = "Sin costo (retiro)";
    $("sum-total").textContent = fmt(neto);
  } else if (envio) {
    $("sum-envio").textContent = envio.gratis ? "Gratis 🎁" : fmt(envio.precio);
    $("sum-total").textContent = fmt(neto + envio.precio);
  } else if (esEnvio() && C.tieneEnvioGratis(marcado("producto"))) {
    $("sum-envio").textContent = "Gratis 🎁";
    $("sum-total").textContent = fmt(neto);
  } else {
    $("sum-envio").textContent = esEnvio() ? "Ingresá tu código postal" : "Elegí cómo recibirlo";
    $("sum-total").textContent = fmt(neto) + " + envío";
  }
}

/* Precarga desde la landing: checkout.html?p=1|2 */
const inicial = new URLSearchParams(location.search).get("p");
if (C.productos[inicial]) form.querySelector(`input[name="producto"][value="${inicial}"]`).checked = true;

// Código desde el link (?cupon=TIKTOK) o guardado al entrar por la portada.
$("cupon-aplicar").addEventListener("click", () => aplicarCupon($("cupon").value));
$("cupon").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); aplicarCupon($("cupon").value); } });
const cuponLink = new URLSearchParams(location.search).get("cupon") || leerCuponGuardado();
if (cuponLink) { $("cupon").value = cuponLink.toUpperCase(); aplicarCupon(cuponLink, true); }

form.addEventListener("change", (e) => { if (e.target.name !== "cupon") updateSummary(); });
form.addEventListener("input", (e) => { if (e.target.name === "cp") updateSummary(); });
updateSummary();

/* ---------- Validación ---------- */
function showError(name, show, text) {
  const el = form.querySelector(`[data-error-for="${name}"]`);
  if (!el) return;
  if (text) el.textContent = text;
  el.hidden = !show;
}

function validate() {
  const v = (n) => (form.elements[n] ? form.elements[n].value.trim() : "");
  const checks = {
    producto: !!marcado("producto"),
    variante: !!marcado("variante"),
    nombre: v("nombre").length >= 3,
    telefono: /^[\d\s()+-]{8,20}$/.test(v("telefono")),
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("email")),
    entrega: !!marcado("entrega"),
    pago: !!marcado("pago"),
    politicas: form.politicas.checked,
    direccion: !esEnvio() || !!(v("calle") && v("localidad") && envioActual()),
  };
  let ok = true;
  Object.entries(checks).forEach(([k, good]) => {
    showError(k, !good);
    if (!good) ok = false;
  });
  return ok;
}

/* ---------- Envío del pedido ---------- */
function payloadPedido() {
  const v = (n) => (form.elements[n] ? form.elements[n].value.trim() : "");
  return {
    producto: marcado("producto"),
    variante: marcado("variante"),
    nombre: v("nombre"),
    telefono: v("telefono"),
    email: v("email"),
    entrega: marcado("entrega"),
    calle: v("calle"),
    depto: v("depto"),
    localidad: v("localidad"),
    provincia: v("provincia"),
    cp: v("cp"),
    pago: marcado("pago"),
    comentarios: v("comentarios"),
    cupon: cuponAplicado ? cuponAplicado.codigo : "",
    politicas: form.politicas.checked,
    empresa: v("empresa"),
  };
}

function mostrarPanelPago(res, pedido) {
  const efectivo = pedido.pago === "efectivo";
  const retiro = C.lugarRetiro(C.retiros[pedido.entrega]); // "Mansilla 928, Ituzaingó"
  const setText = (id, t) => ($(id).textContent = t);

  setText("pp-id", res.id);
  setText("pp-total", fmt(res.total));
  $("pp-transfer").hidden = efectivo;
  $("pp-retiro").hidden = !efectivo;

  let pasos;
  let msg;
  if (efectivo) {
    // Efectivo = siempre retiro en persona: no hay envío ni seguimiento, se coordina por WhatsApp.
    setText("pp-eyebrow", "COMPRA CONFIRMADA");
    setText("pp-titulo", "¡Listo! Tu LOKEBU te espera.");
    setText("pp-id-label", "Número de pedido (mencionalo al retirar)");
    setText("pp-monto-label", "Pagás al retirar");
    setText("pp-lugar", retiro || "");
    $("pp-mapa").href = C.mapaRetiro(retiro);
    setText("pp-forma", `${fmt(res.total)} en efectivo`);
    pasos = [
      "Escribinos por WhatsApp para coordinar día y horario.",
      `Pasá a retirarla por ${retiro}.`,
      "Pagás el total en efectivo al retirarla.",
    ];
    msg = `Hola! Hice el pedido ${res.id} por ${fmt(res.total)} para retirar en ${retiro} y pagar en efectivo. ¿Coordinamos día y horario?`;
    setText("pp-wa", "Coordinar el retiro por WhatsApp");
    $("pp-track").hidden = true;
  } else {
    setText("pp-eyebrow", "PEDIDO RECIBIDO");
    setText("pp-titulo", "Ya casi está. Transferí para confirmarlo.");
    setText("pp-id-label", "Número de pedido");
    setText("pp-monto-label", "Total a transferir");
    setText("pp-alias", C.transferencia.alias);
    setText("pp-titular", C.transferencia.titular);
    setText("pp-banco", C.transferencia.banco);
    pasos = [
      "Transferí el total al alias de arriba.",
      "Enviá el comprobante por WhatsApp con el botón de abajo.",
      retiro
        ? `Cuando confirmemos el pago, coordinamos el retiro en ${retiro}.`
        : "Cuando confirmemos el pago, lo despachamos y te mandamos el número de seguimiento.",
    ];
    msg = `Hola! Te envío el comprobante de la transferencia del pedido ${res.id} por ${fmt(res.total)}. Nombre: ${pedido.nombre}.`;
    setText("pp-wa", "Enviar comprobante por WhatsApp");
    $("pp-track").hidden = false;
    $("pp-track").href = `seguimiento.html?id=${encodeURIComponent(res.id)}&t=${encodeURIComponent(res.acceso)}`;
  }

  $("pp-pasos").replaceChildren(...pasos.map((t) => {
    const li = document.createElement("li");
    li.textContent = t;
    return li;
  }));
  $("pp-wa").href = `https://wa.me/${C.whatsapp}?text=${encodeURIComponent(msg)}`;
  setText("pp-mail", pedido.email ? `También te mandamos estos datos a ${pedido.email}.` : "");

  $("checkout-grid").hidden = true;
  $("pago-panel").hidden = false;
  // Llevar al cliente al cuadro con los pasos a seguir.
  $("pago-panel").scrollIntoView({ behavior: "smooth", block: "start" });
  $("pp-titulo").focus({ preventScroll: true });
}

$("pp-copy").addEventListener("click", async () => {
  const btn = $("pp-copy");
  try {
    await navigator.clipboard.writeText(C.transferencia.alias);
    btn.textContent = "¡Copiado!";
  } catch {
    btn.textContent = "No se pudo copiar";
  }
  setTimeout(() => (btn.textContent = "Copiar alias"), 2000);
});

let enviando = false;
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (enviando) return;
  const errBox = $("submit-error");
  errBox.hidden = true;

  if (!validate()) {
    const first = form.querySelector(".field-error:not([hidden])");
    if (first) first.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  const btn = $("submit-btn");
  const textoOriginal = btn.textContent;
  enviando = true;
  btn.disabled = true;
  btn.textContent = "Registrando pedido…";

  const pedido = payloadPedido();
  try {
    const res = await fetch(PEDIDOS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pedido),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "No pudimos registrar el pedido");

    if (data.linkPago) {
      btn.textContent = "Abriendo Mercado Pago…";
      window.location.assign(data.linkPago);
      return; // se queda bloqueado mientras se va a Mercado Pago
    }
    mostrarPanelPago(data, pedido);
  } catch (err) {
    errBox.textContent = (err.message || "No pudimos registrar el pedido") + ". Si el problema sigue, escribinos por WhatsApp.";
    errBox.hidden = false;
  }
  enviando = false;
  btn.disabled = false;
  btn.textContent = textoOriginal;
});
