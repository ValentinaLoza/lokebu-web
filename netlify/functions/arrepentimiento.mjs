import { getStore } from "@netlify/blobs";
import crypto from "node:crypto";
import AVISO from "../lib/notificar.js";

/*
  Botón de arrepentimiento (Resolución 424/2020 de la Secretaría de Comercio Interior).
  POST /api/arrepentimiento          -> registra la solicitud y devuelve el código de trámite (público)
  GET  /api/arrepentimiento?admin=1  -> lista las solicitudes (header x-admin-token)

  No exige que el pedido coincida: la norma pide que el trámite sea simple y sin registro previo.
  Si coincide (número + teléfono o email), la solicitud queda también anotada en el pedido.
*/

export const config = {
  path: "/api/arrepentimiento",
  rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ["ip", "domain"] },
};

const json = (status, obj) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

const store = () => getStore({ name: "pedidos" });
const texto = (s, max) => String(s ?? "").trim().slice(0, max);
const soloDigitos = (s) => String(s || "").replace(/\D/g, "");

function iguales(a, b) {
  const x = Buffer.from(String(a || ""));
  const y = Buffer.from(String(b || ""));
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
}
const esAdmin = (req) => !!process.env.ADMIN_TOKEN && iguales(req.headers.get("x-admin-token"), process.env.ADMIN_TOKEN);

function generarCodigo() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (const b of crypto.randomBytes(6)) s += chars[b % chars.length];
  const d = new Date();
  return `AR-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}-${s}`;
}

async function crear(req) {
  let v;
  try { v = await req.json(); } catch { return json(400, { error: "Datos inválidos" }); }
  if (v.empresa) return json(400, { error: "No pudimos registrar la solicitud" }); // trampa para bots

  const pedidoId = texto(v.pedido, 30).toUpperCase();
  const nombre = texto(v.nombre, 80);
  const email = texto(v.email, 120);
  const telefono = texto(v.telefono, 25);
  const motivo = texto(v.motivo, 600);

  if (pedidoId.length < 4) return json(400, { error: "Ingresá el número de pedido (está en el mail de confirmación)" });
  if (nombre.length < 3) return json(400, { error: "Ingresá tu nombre" });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { error: "Ingresá un email válido para enviarte la constancia" });
  if (soloDigitos(telefono).length < 8) return json(400, { error: "Ingresá un WhatsApp válido para contactarte" });

  const sol = { codigo: generarCodigo(), pedido: pedidoId, nombre, email, telefono, motivo, creado: new Date().toISOString(), vinculado: false };
  const s = store();

  // Si el pedido existe y los datos coinciden, se anota en el pedido (sin revelar nada al que pregunta).
  try {
    const pedido = /^[A-Z0-9-]+$/.test(pedidoId) ? await s.get(`orders/${pedidoId}`, { type: "json" }) : null;
    if (pedido) {
      const telOk = soloDigitos(pedido.telefono).slice(-8) === soloDigitos(telefono).slice(-8);
      const mailOk = String(pedido.email || "").toLowerCase() === email.toLowerCase();
      if (telOk || mailOk) {
        sol.vinculado = true;
        sol.total = pedido.total;
        pedido.arrepentimiento = { codigo: sol.codigo, creado: sol.creado, motivo };
        await s.setJSON(`orders/${pedidoId}`, pedido);
      }
    }
  } catch (err) {
    console.error("No se pudo vincular el arrepentimiento al pedido:", err.message);
  }

  await s.setJSON(`arrepentimientos/${sol.codigo}`, sol);
  await AVISO.notificarArrepentimiento(sol);
  return json(201, { codigo: sol.codigo });
}

async function listar() {
  const s = store();
  const { blobs } = await s.list({ prefix: "arrepentimientos/" });
  const lista = (await Promise.all(blobs.map((b) => s.get(b.key, { type: "json" })))).filter(Boolean);
  lista.sort((a, b) => String(b.creado).localeCompare(String(a.creado)));
  return json(200, { solicitudes: lista });
}

export default async (req) => {
  if (req.method === "POST") return crear(req);
  if (req.method === "GET") {
    if (!esAdmin(req)) return json(401, { error: "No autorizado" });
    return listar();
  }
  return json(405, { error: "Método no permitido" });
};
