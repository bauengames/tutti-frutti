// Respuestas del rival automático (Frutibot) para "Al azar" cuando no aparece nadie.
// Corre en el servidor de Netlify por el mismo motivo que el juez: la clave de la API
// de Anthropic nunca puede estar en el navegador.

const crypto = require("crypto");

const MAX_LARGO_PEDIDO = 10000;
const MAX_CATEGORIAS = 12;
const MAX_LARGO_CATEGORIA = 40;
const MAX_LARGO_PALABRA = 40;
const TIMEOUT_ANTHROPIC_MS = 9000;

// Limitador básico en memoria, igual que el del juez: solo frena ráfagas obvias.
const llamadasRecientes = new Map();
const VENTANA_RATE_LIMIT_MS = 60 * 1000;
// Por minuto: cada jugador identificado, todos los identificados de una misma red (una casa, una escuela) y, sin
// identificar, los de una misma red.
const MAX_POR_JUGADOR = 20, MAX_POR_RED = 40, MAX_SIN_IDENTIFICAR = 12;

function hayLugar(quien, maximo) {
  const ahora = Date.now();
  // Los que pasaron hace más de un minuto se olvidan, para que la lista no crezca.
  if (llamadasRecientes.size > 500) llamadasRecientes.forEach((v, k) => { if (ahora - v[v.length - 1] >= VENTANA_RATE_LIMIT_MS) llamadasRecientes.delete(k); });
  const llamadas = (llamadasRecientes.get(quien) || []).filter(t => ahora - t < VENTANA_RATE_LIMIT_MS);
  if (llamadas.length >= maximo) return false;
  llamadas.push(ahora);
  llamadasRecientes.set(quien, llamadas);
  return true;
}
function estaBloqueadoPorRateLimit(ip, jugador) {
  if (!jugador) return !hayLugar("red " + ip, MAX_SIN_IDENTIFICAR);
  return !hayLugar("jugador " + jugador, MAX_POR_JUGADOR) || !hayLugar("red con jugador " + ip, MAX_POR_RED);
}

// ---------- Quién pide (15/12/2026) ----------
// La app nueva manda la credencial del jugador (idToken de Firebase, también si juega sin cuenta). Si falta, venció o es
// falsa, el pedido se atiende igual, con el límite de siempre: las versiones viejas y la web no la mandan. Cuando casi
// todos la manden se va a poder exigir. Es el mismo control de avisar.js.
let certificados = null, certificadosHasta = 0;
async function verificarJugador(idToken) {
  if (typeof idToken !== "string" || idToken.length > 4000) return null;
  const partes = idToken.split(".");
  if (partes.length !== 3) return null;
  const leer = x => Buffer.from(x.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  const corte = new AbortController(), reloj = setTimeout(() => corte.abort(), 1200);
  try {
    const cabecera = JSON.parse(leer(partes[0]).toString()), datos = JSON.parse(leer(partes[1]).toString());
    if (cabecera.alg !== "RS256" || datos.aud !== "tuttipuntofrutti" || datos.iss !== "https://securetoken.google.com/tuttipuntofrutti" ||
      typeof datos.sub !== "string" || !datos.sub || !(datos.exp * 1000 > Date.now())) return null;
    if (Date.now() > certificadosHasta) {
      const r = await fetch("https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com", { signal: corte.signal });
      if (!r.ok) return null;
      certificados = await r.json();
      certificadosHasta = Date.now() + 60 * 60 * 1000;
    }
    const cert = certificados[cabecera.kid];
    return cert && crypto.createVerify("RSA-SHA256").update(partes[0] + "." + partes[1]).verify(cert, leer(partes[2])) ? datos.sub : null;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(reloj);
  }
}

const PROMPTS_SISTEMA = {
  es: `Sos un jugador de tutti frutti (también llamado Stop o Basta) de nivel intermedio.
Recibís una letra y una lista de categorías. Para cada categoría escribí TRES respuestas reales distintas en español que empiecen con esa letra, como las escribiría una persona común en una partida: palabras conocidas, no rebuscadas.
Si en una categoría no se te ocurre nada razonable, dejala vacía ([]).
Respondé SOLO con JSON, sin texto adicional ni bloques de código, con este formato:
{"respuestas":{"Categoría":["respuesta","respuesta","respuesta"]}}`,
  en: `You are an average player of a word game like Scattergories.
You receive a letter and a list of categories. For each category write THREE different real answers in English that start with that letter, like a regular person would during a game: well-known words, nothing obscure. Always answer in English, even if the letter or the words look like another language.
If nothing reasonable comes to mind for a category, leave it empty ([]).
Respond ONLY with JSON, no extra text or code fences, in this format:
{"respuestas":{"Category":["answer","answer","answer"]}}`,
  pt: `Você é um jogador mediano de um jogo de palavras como Adedanha (Stop).
Você recebe uma letra e uma lista de categorias. Para cada categoria escreva TRÊS respostas reais diferentes em português que comecem com essa letra, como uma pessoa comum escreveria numa partida: palavras conhecidas, nada rebuscado. Responda sempre em português.
Se nada razoável vier à mente numa categoria, deixe vazio ([]).
Responda APENAS com JSON, sem texto adicional nem blocos de código, neste formato:
{"respuestas":{"Categoria":["resposta","resposta","resposta"]}}`,
  de: `Du bist ein durchschnittlicher Spieler eines Wortspiels wie Stadt, Land, Fluss.
Du bekommst einen Buchstaben und eine Liste von Kategorien. Schreib für jede Kategorie DREI verschiedene echte Antworten auf Deutsch, die mit diesem Buchstaben beginnen, so wie ein normaler Mensch beim Spielen: bekannte Wörter, nichts Ausgefallenes.
Fällt dir für eine Kategorie nichts Vernünftiges ein, lass sie leer ([]).
Antworte NUR mit JSON, ohne zusätzlichen Text oder Codeblöcke, in diesem Format:
{"respuestas":{"Kategorie":["Antwort","Antwort","Antwort"]}}`,
  fr: `Tu es un joueur moyen d'un jeu de mots comme le Petit Bac.
Tu reçois une lettre et une liste de catégories. Pour chaque catégorie, écris TROIS vraies réponses différentes en français qui commencent par cette lettre, comme les écrirait une personne ordinaire pendant une partie : des mots connus, rien de recherché.
Si rien de raisonnable ne te vient pour une catégorie, laisse-la vide ([]).
Réponds UNIQUEMENT en JSON, sans texte supplémentaire ni bloc de code, dans ce format :
{"respuestas":{"Catégorie":["réponse","réponse","réponse"]}}`,
  it: `Sei un giocatore medio di un gioco di parole come Nomi, cose, città.
Ricevi una lettera e un elenco di categorie. Per ogni categoria scrivi TRE risposte vere diverse in italiano che inizino con quella lettera, come le scriverebbe una persona qualunque durante una partita: parole conosciute, niente di ricercato.
Se per una categoria non ti viene in mente niente di ragionevole, lasciala vuota ([]).
Rispondi SOLO con JSON, senza testo aggiuntivo né blocchi di codice, in questo formato:
{"respuestas":{"Categoria":["risposta","risposta","risposta"]}}`,
};

// Compara sin tildes ni mayúsculas, pero la Ñ sigue siendo una letra distinta de la N.
function sinTildes(texto) {
  return texto.toLowerCase()
    .replace(/ñ/g, "\u0000")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/\u0000/g, "ñ");
}

function empiezaConLetra(palabra, letra) {
  const p = sinTildes(palabra).replace(/^[^a-zñ0-9]+/, "");
  const l = sinTildes(letra).trim();
  return l.length > 0 && p.startsWith(l);
}

const HOSTS_PERMITIDOS = new Set([
  "tuttipuntofrutti.com",
  "www.tuttipuntofrutti.com",
  "tuttipuntofrutti.netlify.app",
  "localhost",
  "127.0.0.1",
]);

function esOrigenPermitido(origen) {
  let host;
  try {
    host = new URL(origen).hostname;
  } catch (e) {
    return false;
  }
  return HOSTS_PERMITIDOS.has(host) || host.endsWith("--tuttipuntofrutti.netlify.app");
}

function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return jsonResponse(405, { error: "Método no permitido" });
  }
  const origen = event.headers.origin || event.headers.referer || "";
  if (!esOrigenPermitido(origen)) {
    return jsonResponse(403, { error: "Origen no permitido" });
  }

  if (String(event.body || "").length > MAX_LARGO_PEDIDO) return jsonResponse(413, { error: "Pedido demasiado grande" });
  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch (e) {
    return jsonResponse(400, { error: "JSON inválido" });
  }
  if (!body || typeof body !== "object") return jsonResponse(400, { error: "JSON inválido" });
  const ip = event.headers["x-nf-client-connection-ip"] || event.headers["client-ip"] || "desconocida";
  const jugador = await verificarJugador(body.idToken);
  console.log("rival: " + (jugador ? "identificado" : "sin identificar")); // para saber cuándo se va a poder exigir
  if (estaBloqueadoPorRateLimit(ip, jugador)) {
    return jsonResponse(429, { error: "Demasiadas consultas, esperá un momento" });
  }
  const { letra, categorias, idioma } = body;
  if (typeof letra !== "string" || letra.length < 1 || letra.length > 2 || !Array.isArray(categorias)) {
    return jsonResponse(400, { error: "Formato de pedido inválido" });
  }
  if (categorias.length === 0 || categorias.length > MAX_CATEGORIAS) {
    return jsonResponse(400, { error: "Cantidad de categorías inválida" });
  }
  if (categorias.some(c => typeof c !== "string" || !c.trim() || c.length > MAX_LARGO_CATEGORIA)) {
    return jsonResponse(400, { error: "Una categoría tiene formato inválido" });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return jsonResponse(500, { error: "Falta configurar la clave en el servidor" });
  }

  const promptSistema = PROMPTS_SISTEMA[idioma] || PROMPTS_SISTEMA.es;
  let respuestaAnthropic;
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_ANTHROPIC_MS);
    respuestaAnthropic = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-haiku-5-5",
        max_tokens: 1200,
        // Haiku 5.5 (18/11/2026): 10 veces más barato que Haiku 4.5. Sin pensar antes de contestar
        // y sin "temperature" (Haiku 5.5 no la acepta). Sin temperature repetía siempre lo mismo con la misma
        // letra, así que pide tres respuestas por categoría y acá se elige una al azar.
        thinking: { type: "disabled" },
        system: promptSistema,
        messages: [{ role: "user", content: JSON.stringify({ letra: letra.toUpperCase(), categorias }) }],
      }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
  } catch (e) {
    return jsonResponse(504, { error: "Tardó demasiado en responder" });
  }
  if (!respuestaAnthropic.ok) {
    const detalle = await respuestaAnthropic.text().catch(() => "");
    console.error("Error de Anthropic", respuestaAnthropic.status, detalle.slice(0, 500));
    return jsonResponse(502, { error: "No se pudieron armar las respuestas" });
  }

  const data = await respuestaAnthropic.json().catch(() => null);
  const bloques = (data && Array.isArray(data.content)) ? data.content : [];
  const bloqueTexto = bloques.find(x => x && x.type === "text");
  const texto = (bloqueTexto && bloqueTexto.text) || "";
  let parsed = null;
  try {
    parsed = JSON.parse(texto.trim().replace(/^```json\s*/i, "").replace(/^```\s*/, "").replace(/```\s*$/, ""));
  } catch (e) {
    parsed = null;
  }

  // Solo se devuelven respuestas de las categorías pedidas que empiecen con la letra.
  const respuestas = {};
  const crudas = (parsed && parsed.respuestas && typeof parsed.respuestas === "object") ? parsed.respuestas : {};
  const limpiar = x => (typeof x === "string" ? x.trim().replace(/[.#$\[\]\/]/g, "").slice(0, MAX_LARGO_PALABRA) : "");
  categorias.forEach(cat => {
    // Tres opciones por categoría (o una sola, si el modelo devolvió un texto): una al azar entre las que sirven.
    const opciones = (Array.isArray(crudas[cat]) ? crudas[cat] : [crudas[cat]])
      .map(limpiar).filter(v => v && empiezaConLetra(v, letra));
    if (opciones.length) respuestas[cat] = opciones[Math.floor(Math.random() * opciones.length)];
  });
  return jsonResponse(200, { respuestas });
};
