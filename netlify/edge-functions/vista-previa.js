/* tutti.frutti · vista previa de los links de /jugar (29/12/2026, plan de crecimiento, semana 3).

   WhatsApp, Telegram, Facebook, Instagram, iMessage y compañía no ejecutan JavaScript: arman la vista previa con las
   etiquetas og: del HTML que les da el servidor. Hasta ahora todo /jugar decía "Te invitaron a una partida". Esta
   función cambia solo el título y la descripción según el link (duelo, desafío, Contrarreloj, Frutigrama, amigo,
   Aventura) y SOLO cuando quien pide la página es uno de esos robots: a las personas les llega la página de siempre,
   sin tocar.

   - Lo que llega en el link lo pudo escribir cualquiera: no se muestra nada de ahí salvo un número entero de 0 a 9999
     ya validado. Los demás datos (códigos de duelo y de amigo) solo deciden qué texto fijo va.
   - Si algo falla, Netlify sigue con la página de siempre (onError: "bypass"), con la vista previa de siempre.
   - Costo: las funciones de borde se cuentan como pedidos web comunes (no como cómputo), que ya se pagan igual.
   - Textos en español neutro, como las etiquetas que ya tiene jugar.html (el robot no dice en qué idioma se compartió). */

const ROBOTS = /WhatsApp|facebookexternalhit|Facebot|meta-externalagent|Twitterbot|TelegramBot|Slackbot|Discordbot|LinkedInBot|SkypeUriPreview|redditbot|Pinterest|vkShare|Iframely|Embedly|Applebot/i;
const GRATIS = " Gratis y sin registrarte.";

function numero(v) {
  return v != null && /^\d{1,4}$/.test(v) ? parseInt(v, 10) : null;
}
function puntos(n) {
  return n === 1 ? "1 punto" : n + " puntos";
}

// Qué título y descripción van para este link (null: los de siempre).
export function vista(q) {
  if (q.has("room")) return null; // la de siempre ya habla de la sala
  const duelo = q.get("duelo");
  if (duelo && /^[A-Za-z0-9]{10}$/.test(duelo)) {
    return { titulo: "Te desafiaron a un duelo de tutti frutti", texto: "La misma letra y las mismas categorías: juega la ronda y mira si ganas." + GRATIS };
  }
  if (q.has("desafio")) {
    const n = numero(q.get("desafio"));
    return {
      titulo: n ? "¿Puedes superar " + puntos(n) + "?" : "Desafío del día de tutti frutti",
      texto: "El desafío del día de tutti frutti: la misma letra y las mismas categorías para todos." + GRATIS,
    };
  }
  if (q.has("contrarreloj")) {
    const n = numero(q.get("contrarreloj"));
    return {
      titulo: n ? "¿Puedes superar " + puntos(n) + " en el Contrarreloj?" : "Contrarreloj de tutti frutti",
      texto: "2 minutos para sumar todos los puntos que puedas." + GRATIS,
    };
  }
  if (q.has("frutigrama")) {
    return { titulo: "Frutigrama: adivina la palabra del día", texto: "Seis intentos para adivinar la palabra del día de tutti.frutti." + GRATIS };
  }
  const amigo = q.get("amigo");
  if (amigo && /^[A-Za-z0-9-]{4,14}$/.test(amigo)) {
    return { titulo: "Te invitaron a ser amigos en tutti.frutti", texto: "Agrégalo para mandarse duelos y comparar puntajes." + GRATIS };
  }
  if (q.has("aventura")) {
    return { titulo: "Aventura de tutti frutti", texto: "Pasa niveles completando las categorías antes de que se acabe el tiempo." + GRATIS };
  }
  if (q.has("perfil")) {
    return { titulo: "Arma tu fruta en tutti.frutti", texto: "Elige tu fruta, guarda tus semillas y juega al tutti frutti online." + GRATIS };
  }
  return null;
}

function html(t) {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// Cambia el contenido de las etiquetas de la vista previa (y el título de la pestaña).
export function cambiar(pagina, v) {
  const t = html(v.titulo), d = html(v.texto);
  const meta = (atributo, nombre, valor) => {
    const re = new RegExp("(<meta " + atributo + '="' + nombre + '" content=")[^"]*(")');
    pagina = pagina.replace(re, (_, a, b) => a + valor + b);
  };
  meta("property", "og:title", t);
  meta("property", "og:description", d);
  meta("property", "og:image:alt", t);
  meta("name", "twitter:title", t);
  meta("name", "twitter:description", d);
  return pagina.replace(/<title>[^<]*<\/title>/, "<title>" + t + " · tutti.frutti</title>");
}

export default async (request, context) => {
  if (!ROBOTS.test(request.headers.get("user-agent") || "")) return; // personas: la página de siempre
  const v = vista(new URL(request.url).searchParams);
  if (!v) return;
  const res = await context.next();
  if (!res.ok || !(res.headers.get("content-type") || "").includes("text/html")) return res;
  const headers = new Headers(res.headers);
  headers.delete("content-length");
  headers.delete("etag");
  return new Response(cambiar(await res.text(), v), { status: res.status, headers });
};

export const config = { path: ["/jugar", "/jugar/"], onError: "bypass" };
