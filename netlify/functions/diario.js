// Números del desafío del día para la app: cuántos jugaron y a qué porcentaje le ganaste.
// Va en netlify/functions/diario.js del sitio. Lee daily/{fecha} con la cuenta de servicio (las reglas no
// dejan que un teléfono lea más que el top 10) y devuelve solo números, nunca nombres.
// Necesita la variable de entorno FIREBASE_SERVICE_ACCOUNT (la misma de avisar.js y juez.js).
//
// Pedido (POST): { fecha: "2026-10-16", puntos: 120 }   (puntos es opcional). Los días con modo usan
// "2026-11-10-sopa" (daily/{fecha}-{modo}, ver getDailyChallenge en jugar.html).
// Respuesta:     { jugaron: 1240, mejorQue: 70 }        (mejorQue solo si mandaste puntos)
// Cada fecha se lee como mucho una vez cada 3 minutos (queda en memoria mientras la función sigue viva).

const crypto = require("crypto");

const BASE = "https://tuttipuntofrutti-default-rtdb.firebaseio.com";
const CACHE_MS = 3 * 60 * 1000;

const b64url = (buf) => Buffer.from(buf).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
const responder = (status, cuerpo) => ({ statusCode: status, headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });

// ---------- Acceso de administrador (cuenta de servicio) ----------
let acceso = null, accesoHasta = 0;
async function tokenDeAcceso() {
  if (acceso && Date.now() < accesoHasta) return acceso;
  const cuenta = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || "{}");
  const ahora = Math.floor(Date.now() / 1000);
  const cabecera = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const cuerpo = b64url(JSON.stringify({
    iss: cuenta.client_email, aud: "https://oauth2.googleapis.com/token", iat: ahora, exp: ahora + 3600,
    scope: "https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email",
  }));
  const firma = b64url(crypto.createSign("RSA-SHA256").update(cabecera + "." + cuerpo).sign(cuenta.private_key));
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=" + cabecera + "." + cuerpo + "." + firma,
  });
  const datos = await r.json();
  if (!datos.access_token) throw new Error("sin acceso");
  acceso = datos.access_token;
  accesoHasta = Date.now() + 50 * 60 * 1000;
  return acceso;
}

// Puntajes del día (ordenados), con memoria de unos minutos. Si Firebase falla se usa lo último que se leyó bien (hasta un
// día); si no hay nada, se contesta con error y la app esconde la frase. Antes un error se leía como "jugaron 0".
const memoria = {};
async function puntajes(fecha) {
  const m = memoria[fecha];
  if (m && Date.now() - m.at < CACHE_MS) return m.lista;
  let datos;
  try {
    const r = await fetch(`${BASE}/daily/${fecha}.json`, { headers: { Authorization: "Bearer " + (await tokenDeAcceso()) } });
    if (!r.ok) throw new Error("Firebase " + r.status);
    datos = await r.json();
  } catch (e) {
    if (m) return m.lista;
    throw e;
  }
  const lista = Object.values(datos || {}).map((x) => Number(x && x.score) || 0).sort((a, b) => a - b);
  memoria[fecha] = { at: Date.now(), lista };
  Object.keys(memoria).forEach((k) => { if (Date.now() - memoria[k].at > 24 * 60 * 60 * 1000) delete memoria[k]; });
  return lista;
}

// Los mismos controles básicos del juez: de dónde viene el pedido y cuántos por minuto desde una misma red.
const HOSTS_PERMITIDOS = new Set(["tuttipuntofrutti.com", "www.tuttipuntofrutti.com", "tuttipuntofrutti.netlify.app", "localhost", "127.0.0.1"]);
function esOrigenPermitido(origen) {
  let host;
  try { host = new URL(origen).hostname; } catch (e) { return false; }
  return HOSTS_PERMITIDOS.has(host) || host.endsWith("--tuttipuntofrutti.netlify.app");
}
const llamadasRecientes = new Map(), VENTANA_MS = 60 * 1000, MAX_POR_RED = 30;
function hayLugar(ip) {
  const ahora = Date.now();
  if (llamadasRecientes.size > 500) llamadasRecientes.forEach((v, k) => { if (ahora - v[v.length - 1] >= VENTANA_MS) llamadasRecientes.delete(k); });
  const llamadas = (llamadasRecientes.get(ip) || []).filter((t) => ahora - t < VENTANA_MS);
  if (llamadas.length >= MAX_POR_RED) return false;
  llamadas.push(ahora);
  llamadasRecientes.set(ip, llamadas);
  return true;
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return responder(405, { error: "método" });
  if (!esOrigenPermitido(event.headers.origin || event.headers.referer || "")) return responder(403, { error: "origen" });
  if (!hayLugar(event.headers["x-nf-client-connection-ip"] || event.headers["client-ip"] || "desconocida")) return responder(429, { error: "demasiados" });
  let pedido;
  try { pedido = JSON.parse(event.body || "{}"); } catch (e) { return responder(400, { error: "pedido" }); }
  const fecha = String(pedido.fecha || "");
  if (!/^\d{4}-\d{2}-\d{2}(-(sopa|ciegas|prohibida|locas|velocidad|lluvia))?$/.test(fecha)) return responder(400, { error: "fecha" });
  // Solo fechas cercanas (el desafío de hoy, con margen por zonas horarias): así nadie puede hacer que la
  // función lea la base para cualquier fecha ni llenar la memoria de fechas inventadas.
  const dias = (Date.parse(fecha.slice(0, 10) + "T12:00:00Z") - Date.now()) / 86400000;
  if (!(dias > -3 && dias < 2)) return responder(400, { error: "fecha" });
  try {
    const lista = await puntajes(fecha);
    const salida = { jugaron: lista.length };
    if (pedido.puntos != null && lista.length > 1) {
      const p = Number(pedido.puntos) || 0;
      // Cuántos hicieron menos que vos, sin contarte a vos mismo.
      let menos = 0;
      while (menos < lista.length && lista[menos] < p) menos++;
      salida.mejorQue = Math.min(100, Math.round((100 * menos) / (lista.length - 1)));
    }
    return responder(200, salida);
  } catch (e) {
    return responder(500, { error: "servidor" });
  }
};
