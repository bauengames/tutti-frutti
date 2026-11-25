// Notificaciones de tutti.frutti (app de iPhone): un jugador le pide al servidor que le avise algo a otro.
// Va en netlify/functions/avisar.js del sitio. No usa librerías: verifica la credencial de Firebase del que
// pide, lee la base con la cuenta de servicio y manda la notificación por Firebase Cloud Messaging.
// Necesita la variable de entorno FIREBASE_SERVICE_ACCOUNT (el JSON completo de la cuenta de servicio).
//
// Tipos (cada uno se verifica en la base antes de mandar):
//   duelo         → el que pide creó el duelo, el destino es su amigo y el duelo está en su bandeja.
//   duelo_ganado  → el destino creó el duelo y el que pide lo jugó con más puntos.
//   liga          → los dos están en el mismo grupo de la liga de esta semana y el que pide tiene más XP.
//   amigo         → el que pide y el destino ya son amigos (los dos lados de la lista).
//   solicitud     → el que pide le mandó una solicitud de amistad al destino (friendRequests/{destino}/{quien}).
//   record        → son amigos y el mejor Contrarreloj del que pide es mayor que el del destino.
//   turno         → duelo por turnos (partidas/{id}): los dos son jugadores del duelo y ahora le toca al destino.
//   grupo         → duelo en grupo (grupos/{id}): los dos están en el grupo, que sigue abierto (ronda nueva o invitación).
//   sala          → invitación a una sala online: son amigos y el que pide está en la sala (rooms/{código}/players).
//   racha         → racha de a dos (rachasAmigos/{a_b}): el que pide ya jugó hoy y el destino todavía no.
//   regalo        → el que pide le dejó un regalo al destino (regalosAmigos/{destino}/{quien}) y son amigos de los dos lados.
//   prueba        → un aviso a uno mismo, para probar que las notificaciones llegan (solo a tu propio teléfono).
// Límite: cada destino recibe como mucho un aviso de cada tipo cada cierto tiempo (avisos/{uid}/{tipo}).

const crypto = require("crypto");

const PROYECTO = "tuttipuntofrutti";
const BASE = "https://tuttipuntofrutti-default-rtdb.firebaseio.com";
const ESPERA_MS = { duelo: 2 * 60 * 1000, duelo_ganado: 2 * 60 * 1000, liga: 6 * 60 * 60 * 1000, amigo: 24 * 60 * 60 * 1000, solicitud: 24 * 60 * 60 * 1000, record: 6 * 60 * 60 * 1000, prueba: 60 * 1000, turno: 60 * 1000, grupo: 60 * 1000, sala: 60 * 1000, racha: 20 * 60 * 60 * 1000, regalo: 60 * 60 * 1000 };

const TEXTOS = {
  es: {
    amigo: ["¡Tenés un amigo nuevo!", "{n} te agregó como amigo. ¿Le mandás un duelo?"],
    solicitud: ["¡Te quieren de amigo!", "{n} te mandó una solicitud de amistad."],
    record: ["¡Te superaron en Contrarreloj!", "{n} superó tu mejor puntaje. ¿Lo recuperás?"],
    prueba: ["¡Funciona!", "Las notificaciones de tutti.frutti te llegan bien."],
    duelo: ["¡Te desafiaron!", "{n} te mandó un duelo. ¿Te animás?"],
    duelo_ganado: ["¡Te ganaron el duelo!", "{n} hizo más puntos que vos. ¿Revancha?"],
    liga: ["¡Te pasaron en la liga!", "{n} te pasó en la liga de esta semana. Jugá y recuperá tu lugar."],
    turno: ["¡Te toca!", "{n} jugó su turno en el duelo. ¡Te toca!"],
    grupo: ["¡Te toca en el grupo!", "{n} armó una ronda en el duelo en grupo. ¡Jugala!"],
    racha: ["¡Tu racha te espera!", "{n} ya jugó hoy: no dejes que se apague la racha de {d} días."],
    racha_corta: ["¡Tu racha te espera!", "{n} ya jugó hoy: jugá vos también para que la racha siga."],
    regalo: ["¡Te llegó un regalo!", "{n} te mandó un regalo. Abrí la app para verlo."],
    sala: ["¡Te invitan a jugar!", "{n} te espera en su sala de tutti.frutti. ¿Entrás?"],
  },
  en: {
    amigo: ["You have a new friend!", "{n} added you as a friend. Send them a duel?"],
    solicitud: ["New friend request!", "{n} sent you a friend request."],
    record: ["Your record was beaten!", "{n} beat your best Time Attack score. Win it back?"],
    prueba: ["It works!", "tutti.frutti notifications are reaching you."],
    duelo: ["You've been challenged!", "{n} sent you a duel. Up for it?"],
    duelo_ganado: ["You lost the duel!", "{n} scored more than you. Rematch?"],
    liga: ["You were overtaken!", "{n} passed you in this week's league. Play and take your spot back."],
    turno: ["Your turn!", "{n} played their turn in your duel. Your move!"],
    grupo: ["Your turn in the group!", "{n} set up a round in your group duel. Play it!"],
    racha: ["Your streak is waiting!", "{n} already played today: don't let your {d}-day streak go out."],
    racha_corta: ["Your streak is waiting!", "{n} already played today: play too to keep your streak going."],
    regalo: ["You got a gift!", "{n} sent you a gift. Open the app to see it."],
    sala: ["You're invited to play!", "{n} is waiting for you in their tutti.frutti room. Join?"],
  },
  pt: {
    amigo: ["Você tem um amigo novo!", "{n} te adicionou como amigo. Que tal mandar um duelo?"],
    solicitud: ["Pedido de amizade!", "{n} te mandou um pedido de amizade."],
    record: ["Te superaram no Contrarrelógio!", "{n} superou sua melhor pontuação. Vai recuperar?"],
    prueba: ["Funciona!", "As notificações do tutti.frutti estão chegando."],
    duelo: ["Você foi desafiado!", "{n} te mandou um duelo. Topa?"],
    duelo_ganado: ["Você perdeu o duelo!", "{n} fez mais pontos que você. Revanche?"],
    liga: ["Te passaram na liga!", "{n} te passou na liga desta semana. Jogue e recupere seu lugar."],
    turno: ["Sua vez!", "{n} jogou o turno no duelo. Sua vez!"],
    grupo: ["Sua vez no grupo!", "{n} montou uma rodada no duelo em grupo. Jogue!"],
    racha: ["Sua sequência está esperando!", "{n} já jogou hoje: não deixe a sequência de {d} dias se apagar."],
    racha_corta: ["Sua sequência está esperando!", "{n} já jogou hoje: jogue você também para a sequência continuar."],
    regalo: ["Chegou um presente!", "{n} te mandou um presente. Abra o app para ver."],
    sala: ["Te convidaram para jogar!", "{n} está te esperando na sala do tutti.frutti. Vai entrar?"],
  },
  de: {
    amigo: ["Du hast einen neuen Freund!", "{n} hat dich als Freund hinzugefügt. Schickst du ein Duell?"],
    solicitud: ["Neue Freundschaftsanfrage!", "{n} hat dir eine Freundschaftsanfrage geschickt."],
    record: ["Dein Rekord wurde geknackt!", "{n} hat dein bestes Zeitrennen übertroffen. Holst du es dir zurück?"],
    prueba: ["Es funktioniert!", "Die Mitteilungen von tutti.frutti kommen bei dir an."],
    duelo: ["Du wurdest herausgefordert!", "{n} hat dir ein Duell geschickt. Bist du dabei?"],
    duelo_ganado: ["Duell verloren!", "{n} hat mehr Punkte geholt als du. Revanche?"],
    liga: ["Du wurdest überholt!", "{n} hat dich in der Liga dieser Woche überholt. Spiel und hol dir deinen Platz zurück."],
    turno: ["Du bist dran!", "{n} hat im Duell gespielt. Jetzt du!"],
    grupo: ["Du bist dran in der Gruppe!", "{n} hat eine Runde im Gruppenduell zusammengestellt. Spiel sie!"],
    racha: ["Eure Serie wartet!", "{n} hat heute schon gespielt: Lass eure Serie von {d} Tagen nicht abreißen."],
    racha_corta: ["Eure Serie wartet!", "{n} hat heute schon gespielt: Spiel auch, damit eure Serie weitergeht."],
    regalo: ["Du hast ein Geschenk!", "{n} hat dir ein Geschenk geschickt. Öffne die App, um es zu sehen."],
    sala: ["Du bist eingeladen!", "{n} wartet in einem tutti.frutti-Raum auf dich. Kommst du?"],
  },
  fr: {
    amigo: ["Tu as un nouvel ami !", "{n} t'a ajouté en ami. Tu lui envoies un duel ?"],
    solicitud: ["Nouvelle demande d'ami !", "{n} t'a envoyé une demande d'ami."],
    record: ["Ton record est battu !", "{n} a dépassé ton meilleur score au Contre-la-montre. Tu le reprends ?"],
    prueba: ["Ça marche !", "Les notifications de tutti.frutti t'arrivent bien."],
    duelo: ["On te lance un défi !", "{n} t'a envoyé un duel. Tu relèves le défi ?"],
    duelo_ganado: ["Duel perdu !", "{n} a fait plus de points que toi. Revanche ?"],
    liga: ["On t'a dépassé !", "{n} t'a dépassé dans la ligue de cette semaine. Joue et reprends ta place."],
    turno: ["À toi de jouer !", "{n} a joué son tour dans le duel. À toi !"],
    grupo: ["À toi dans le groupe !", "{n} a lancé une manche dans le duel en groupe. Joue-la !"],
    racha: ["Votre série vous attend !", "{n} a déjà joué aujourd'hui : ne laisse pas s'éteindre votre série de {d} jours."],
    racha_corta: ["Votre série vous attend !", "{n} a déjà joué aujourd'hui : joue toi aussi pour que la série continue."],
    regalo: ["Tu as reçu un cadeau !", "{n} t'a envoyé un cadeau. Ouvre l'app pour le voir."],
    sala: ["On t'invite à jouer !", "{n} t'attend dans un salon tutti.frutti. Tu viens ?"],
  },
  it: {
    amigo: ["Hai un nuovo amico!", "{n} ti ha aggiunto agli amici. Gli mandi un duello?"],
    solicitud: ["Nuova richiesta di amicizia!", "{n} ti ha mandato una richiesta di amicizia."],
    record: ["Il tuo record è stato battuto!", "{n} ha superato il tuo miglior punteggio in Contro il tempo. Te lo riprendi?"],
    prueba: ["Funziona!", "Le notifiche di tutti.frutti ti arrivano."],
    duelo: ["Ti hanno sfidato!", "{n} ti ha mandato un duello. Accetti?"],
    duelo_ganado: ["Duello perso!", "{n} ha fatto più punti di te. Rivincita?"],
    liga: ["Ti hanno superato!", "{n} ti ha superato nella lega di questa settimana. Gioca e riprenditi il posto."],
    turno: ["Tocca a te!", "{n} ha giocato il suo turno nel duello. Tocca a te!"],
    grupo: ["Tocca a te nel gruppo!", "{n} ha preparato un turno nel duello di gruppo. Giocalo!"],
    racha: ["La vostra serie ti aspetta!", "{n} ha già giocato oggi: non lasciare che si spenga la vostra serie di {d} giorni."],
    racha_corta: ["La vostra serie ti aspetta!", "{n} ha già giocato oggi: gioca anche tu perché la serie continui."],
    regalo: ["Ti è arrivato un regalo!", "{n} ti ha mandato un regalo. Apri l'app per vederlo."],
    sala: ["Ti invitano a giocare!", "{n} ti aspetta in una stanza di tutti.frutti. Entri?"],
  },
};

// ---------- Utilidades ----------
const b64url = (buf) => Buffer.from(buf).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
const desdeB64url = (s) => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
const responder = (status, cuerpo) => ({ statusCode: status, headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
const limpiarNombre = (s) => String(s || "").replace(/[\u0000-\u001f]/g, "").slice(0, 30) || "Alguien";

// Mismo cálculo de semana que el juego (lunes a las 3 de la mañana, hora de Argentina).
function semanaActual() {
  const shifted = new Date(Date.now() - 3 * 3600 * 1000);
  const date = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((date - yearStart) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

// ---------- Credencial del jugador (Firebase ID token) ----------
let certificados = null, certificadosHasta = 0;
async function verificarJugador(idToken) {
  const partes = String(idToken || "").split(".");
  if (partes.length !== 3) throw new Error("credencial inválida");
  const cabecera = JSON.parse(desdeB64url(partes[0]).toString());
  const datos = JSON.parse(desdeB64url(partes[1]).toString());
  if (Date.now() > certificadosHasta) {
    const r = await fetch("https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com");
    certificados = await r.json();
    certificadosHasta = Date.now() + 60 * 60 * 1000;
  }
  const cert = certificados[cabecera.kid];
  if (!cert || cabecera.alg !== "RS256") throw new Error("credencial inválida");
  const ok = crypto.createVerify("RSA-SHA256").update(partes[0] + "." + partes[1]).verify(cert, desdeB64url(partes[2]));
  const ahora = Math.floor(Date.now() / 1000);
  if (!ok || datos.aud !== PROYECTO || datos.iss !== "https://securetoken.google.com/" + PROYECTO || !datos.sub || datos.exp < ahora) {
    throw new Error("credencial inválida");
  }
  return datos.sub;
}

// ---------- Acceso de administrador (cuenta de servicio) ----------
let acceso = null, accesoHasta = 0;
async function tokenDeAcceso() {
  if (acceso && Date.now() < accesoHasta) return acceso;
  const cuenta = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || "{}");
  const ahora = Math.floor(Date.now() / 1000);
  const cabecera = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const cuerpo = b64url(JSON.stringify({
    iss: cuenta.client_email, aud: "https://oauth2.googleapis.com/token", iat: ahora, exp: ahora + 3600,
    scope: "https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/firebase.messaging",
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
async function leer(ruta) {
  const r = await fetch(`${BASE}/${ruta}.json`, { headers: { Authorization: "Bearer " + (await tokenDeAcceso()) } });
  return r.ok ? r.json() : null;
}
async function escribir(ruta, valor) {
  await fetch(`${BASE}/${ruta}.json`, { method: valor === null ? "DELETE" : "PUT", headers: { Authorization: "Bearer " + (await tokenDeAcceso()) }, body: valor === null ? undefined : JSON.stringify(valor) });
}

const seguro = (s) => /^[A-Za-z0-9_-]{1,64}$/.test(String(s || ""));

// ---------- Función ----------
exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return responder(405, { error: "método" });
  let pedido;
  try { pedido = JSON.parse(event.body || "{}"); } catch (e) { return responder(400, { error: "pedido" }); }
  const { tipo, destino } = pedido;
  // Solo los tipos que se verifican (racha_corta es un texto, no un tipo que se pueda pedir).
  if (!TEXTOS.es[tipo] || !ESPERA_MS[tipo] || !seguro(destino)) return responder(400, { error: "pedido" });

  let quien;
  try { quien = await verificarJugador(pedido.idToken); } catch (e) { return responder(401, { error: "credencial" }); }
  // A uno mismo solo se puede mandar la prueba (y la prueba, solo a uno mismo).
  if ((quien === destino) !== (tipo === "prueba")) return responder(400, { error: "pedido" });

  try {
    // ¿Es cierto lo que dice? (y de paso, el nombre del que pide, sacado de la base, no del pedido)
    let nombre = null, link = "tuttifrutti://jugar", rachaDias = 0;
    if (tipo === "duelo" || tipo === "duelo_ganado") {
      if (!/^[A-Za-z0-9]{10}$/.test(String(pedido.duelo || ""))) return responder(400, { error: "pedido" });
      const duelo = await leer(`duels/${pedido.duelo}`);
      if (!duelo || !duelo.creator) return responder(403, { error: "no corresponde" });
      if (tipo === "duelo") {
        const amigos = await leer(`friends/${destino}/${quien}`);
        const enBandeja = await leer(`duelInbox/${destino}/${pedido.duelo}`);
        if (duelo.creator.uid !== quien || !amigos || !enBandeja) return responder(403, { error: "no corresponde" });
        nombre = duelo.creator.name;
      } else {
        const mio = duelo.rivals && duelo.rivals[quien];
        if (duelo.creator.uid !== destino || !mio || (mio.score || 0) <= (duelo.creator.score || 0)) return responder(403, { error: "no corresponde" });
        nombre = mio.name;
      }
      link = "tuttifrutti://jugar?duelo=" + pedido.duelo;
    } else if (tipo === "amigo" || tipo === "record") {
      const ida = await leer(`friends/${quien}/${destino}`), vuelta = await leer(`friends/${destino}/${quien}`);
      if (!ida || !vuelta) return responder(403, { error: "no corresponde" });
      const yo = await leer(`profiles/${quien}`);
      if (!yo) return responder(403, { error: "no corresponde" });
      if (tipo === "record") {
        const otro = await leer(`profiles/${destino}/stats/best`);
        if (!((yo.stats && yo.stats.best || 0) > (otro || 0))) return responder(403, { error: "no corresponde" });
      }
      nombre = yo.name;
      link = "tuttifrutti://jugar?amigos";
    } else if (tipo === "solicitud") {
      const pedidoAmistad = await leer(`friendRequests/${destino}/${quien}`);
      if (!pedidoAmistad) return responder(403, { error: "no corresponde" });
      nombre = pedidoAmistad.name;
      link = "tuttifrutti://jugar?amigos";
    } else if (tipo === "turno") {
      if (!/^[A-Za-z0-9]{10}$/.test(String(pedido.partida || ""))) return responder(400, { error: "pedido" });
      const p = await leer(`partidas/${pedido.partida}`);
      const jugadores = p ? [p.a, p.b] : [];
      if (!p || p.fin || !jugadores.includes(quien) || !jugadores.includes(destino)) return responder(403, { error: "no corresponde" });
      nombre = (p.p && p.p[quien] && p.p[quien].n) || null;
      link = "tuttifrutti://jugar?partida=" + pedido.partida;
    } else if (tipo === "grupo") {
      if (!/^[A-Za-z0-9]{10}$/.test(String(pedido.grupo || ""))) return responder(400, { error: "pedido" });
      const g = await leer(`grupos/${pedido.grupo}`);
      if (!g || g.fin || !g.j || !g.j[quien] || !g.j[destino]) return responder(403, { error: "no corresponde" });
      nombre = (g.p && g.p[quien] && g.p[quien].n) || null;
      link = "tuttifrutti://jugar?grupo=" + pedido.grupo;
    } else if (tipo === "sala") {
      if (!/^[A-Z0-9]{3,8}$/.test(String(pedido.sala || ""))) return responder(400, { error: "pedido" });
      const ida = await leer(`friends/${quien}/${destino}`), vuelta = await leer(`friends/${destino}/${quien}`);
      const yo = await leer(`rooms/${pedido.sala}/players/${quien}`);
      if (!ida || !vuelta || !yo) return responder(403, { error: "no corresponde" });
      nombre = yo.name;
      link = "tuttifrutti://jugar?room=" + pedido.sala;
    } else if (tipo === "racha") {
      // Id del par: los dos uids ordenados (igual que la app). Si la app lo manda, tiene que coincidir.
      const id = quien < destino ? quien + "_" + destino : destino + "_" + quien;
      if (pedido.racha != null && pedido.racha !== id) return responder(400, { error: "pedido" });
      const [rt, amigo] = await Promise.all([leer(`rachasAmigos/${id}`), leer(`friends/${quien}/${destino}`)]);
      const u = (rt && rt.u) || {};
      // "Hoy" es la fecha del teléfono de quien jugó: vale cualquier fecha que sea hoy en alguna zona horaria.
      const dias = [-14, 0, 14].map((h) => new Date(Date.now() + h * 3600 * 1000).toISOString().slice(0, 10));
      if (!rt || !amigo || ![rt.a, rt.b].includes(quien) || ![rt.a, rt.b].includes(destino) || !dias.includes(u[quien]) || u[destino] === u[quien]) {
        return responder(403, { error: "no corresponde" });
      }
      const perfil = await leer(`profiles/${quien}`);
      nombre = (perfil && perfil.name) || null;
      rachaDias = Number(rt.n) || 0;
      link = "tuttifrutti://jugar?racha";
    } else if (tipo === "regalo") {
      const [regalo, ida, vuelta] = await Promise.all([leer(`regalosAmigos/${destino}/${quien}`), leer(`friends/${quien}/${destino}`), leer(`friends/${destino}/${quien}`)]);
      if (!regalo || !ida || !vuelta) return responder(403, { error: "no corresponde" });
      nombre = regalo.name || null;
      link = "tuttifrutti://jugar?regalo";
    } else if (tipo === "liga") {
      const semana = semanaActual();
      if (pedido.semana !== semana || !/^[0-4]$/.test(String(pedido.div)) || !/^[0-9]{1,5}$/.test(String(pedido.grupo))) return responder(400, { error: "pedido" });
      const ruta = `ligas/${semana}/${pedido.div}/${pedido.grupo}`;
      const yo = await leer(`${ruta}/${quien}`), otro = await leer(`${ruta}/${destino}`);
      if (!yo || !otro || (yo.xp || 0) <= (otro.xp || 0)) return responder(403, { error: "no corresponde" });
      nombre = yo.name;
      link = "tuttifrutti://jugar?liga";
    }

    // (24/11) La app mandaba "?" si el jugador todavía no había jugado desde que la abrió: el nombre sale de su perfil.
    if (tipo !== "prueba" && (!nombre || nombre === "?")) {
      const perfil = await leer(`profiles/${quien}/name`);
      if (typeof perfil === "string" && perfil.trim()) nombre = perfil;
    }

    // Límite: un aviso de cada tipo cada tanto, por destino.
    // "amigo", "solicitud", "turno", "grupo", "sala" y "racha" se limitan por cada par (la espera de ESPERA_MS: un día
    // para amigo y solicitud, un minuto para turno, grupo y sala, y 20 horas para racha: uno por día); el resto, por destino.
    const limite = ["amigo", "solicitud", "turno", "grupo", "sala", "racha", "regalo"].includes(tipo) ? `avisos/${destino}/${tipo}_${quien}` : `avisos/${destino}/${tipo}`;
    const ultimo = await leer(limite);
    if (ultimo && Date.now() - ultimo < ESPERA_MS[tipo]) return responder(200, { ok: true, salteado: true });
    await escribir(limite, Date.now());

    const datos = await leer(`tokens/${destino}`);
    if (!datos || !datos.t) return responder(200, { ok: true, sinTelefono: true });
    const t = TEXTOS[datos.lang] || TEXTOS.es;
    const [titulo, cuerpo] = t[tipo === "racha" && rachaDias < 2 ? "racha_corta" : tipo];
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${PROYECTO}/messages:send`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + (await tokenDeAcceso()) },
      body: JSON.stringify({ message: {
        token: datos.t,
        notification: { title: titulo, body: cuerpo.replace("{n}", limpiarNombre(nombre)).replace("{d}", String(rachaDias)) },
        data: { link },
        apns: { payload: { aps: { sound: "default" } } },
      } }),
    });
    if (r.status === 404 || r.status === 400) {
      const err = await r.json().catch(() => ({}));
      if (JSON.stringify(err).includes("UNREGISTERED")) await escribir(`tokens/${destino}`, null);
    }
    if (tipo === "prueba" && !r.ok) return responder(200, { ok: false, fcm: r.status, detalle: (await r.text().catch(() => "")).slice(0, 300) });
    return responder(200, { ok: r.ok });
  } catch (e) {
    console.error("avisar", e && e.message);
    return responder(500, { error: "servidor", detalle: tipo === "prueba" ? String(e && e.message).slice(0, 200) : undefined });
  }
};
