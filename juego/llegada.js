/* tutti.frutti · web · pantalla de llegada desde un link compartido (26/12/2026, plan de crecimiento, semana 1).
   Las fichas de la app y de la web mandan:
   - /jugar?desafio=64&dia=2026-12-26&de=ficha_desafio  → "¿Superás los 64 puntos?" y el desafío de hoy.
   - /jugar?contrarreloj=210&de=ficha_contrarreloj      → lo mismo con el Contrarreloj.
   - /jugar?desafio (sin puntaje, el link de siempre)   → "Desafío del día".
   Antes caían en el inicio común y para jugar había que bajar a buscar el nombre (en iPhone, unos 10 pasos).
   Ahora: nombre y Jugar, como la invitación a un duelo. Al tocar Jugar arranca directo, sin "Cómo se juega" ni la
   presentación del modo (el texto de la pantalla ya lo dice).
   - Si "dia" no es hoy: "Ese desafío ya terminó", con el de hoy para jugar. Si ya jugó el de hoy: su resultado.
   - Los números y la fecha vienen de afuera: se validan (entero de 0 a 9999; fecha AAAA-MM-DD) y van como texto.
   - También la usa el desafío del inicio cuando falta el nombre (antes: alert y foco a un campo que en iPhone quedaba
     más de una pantalla abajo, sin teclado). Para el duelo, si falta el nombre, se pide en una ventanita.
   - "Abrir en la app": solo en Android (intent://, si no la tiene va a Google Play).
   La dirección con la que se llegó la guarda jugar.html al cargar (window.__llegada), antes de que el juego la limpie.
   Se carga al final, con todo lo demás ya armado. */
(function () {
  var TEXTOS = {
    es: {
      supera: "¿Superás los {n} puntos?", supera_1: "¿Superás 1 punto?",
      desafio: "Desafío del día", desafio_lead: "El desafío de hoy: la misma letra y las mismas categorías para todos.",
      desafio_paso: "Te pasaron el desafío de hoy: la misma letra y las mismas categorías para todos.",
      termino: "Ese desafío ya terminó", termino_lead: "Era el del {dia} y sacaron {n} puntos. El de hoy es nuevo: ¿lo jugás?",
      termino_lead_sin: "Era el del {dia}. El de hoy es nuevo: ¿lo jugás?",
      cats: "{n} categorías.", una: "Tenés una sola oportunidad por día.",
      cr: "Contrarreloj", cr_lead: "2 minutos para sumar todos los puntos que puedas.",
      cr_paso: "Te pasaron un Contrarreloj: 2 minutos para sumar todos los puntos que puedas.",
      cr_modo: "Jugás solo, contra el reloj. Cada palabra válida suma y pasás a la letra siguiente, aunque alguna esté mal.",
      jugar: "Jugar", otros: "Ver otros juegos", app: "Abrir en la app", falta: "Escribí tu nombre para jugar.", seguir: "Seguir",
      nombre_duelo: "¿Cómo te llamás? Lo va a ver quien reciba el duelo.",
    },
    en: {
      supera: "Can you beat {n} points?", supera_1: "Can you beat 1 point?",
      desafio: "Daily challenge", desafio_lead: "Today's challenge: same letter and same categories for everyone.",
      desafio_paso: "Someone sent you today's challenge: same letter and same categories for everyone.",
      termino: "That challenge is over", termino_lead: "It was the one from {dia} and they scored {n} points. Today's is new: want to play?",
      termino_lead_sin: "It was the one from {dia}. Today's is new: want to play?",
      cats: "{n} categories.", una: "You get one try per day.",
      cr: "Time Attack", cr_lead: "2 minutes to score as many points as you can.",
      cr_paso: "Someone sent you a Time Attack: 2 minutes to score as many points as you can.",
      cr_modo: "You play solo against the clock. Every valid word scores and you move on to the next letter, even if one is wrong.",
      jugar: "Play", otros: "See other games", app: "Open in the app", falta: "Type your name to play.", seguir: "Continue",
      nombre_duelo: "What's your name? Whoever gets the duel will see it.",
    },
    pt: {
      supera: "Você supera os {n} pontos?", supera_1: "Você supera 1 ponto?",
      desafio: "Desafio do dia", desafio_lead: "O desafio de hoje: a mesma letra e as mesmas categorias para todos.",
      desafio_paso: "Te mandaram o desafio de hoje: a mesma letra e as mesmas categorias para todos.",
      termino: "Esse desafio já terminou", termino_lead: "Era o do dia {dia} e fizeram {n} pontos. O de hoje é novo: vamos jogar?",
      termino_lead_sin: "Era o do dia {dia}. O de hoje é novo: vamos jogar?",
      cats: "{n} categorias.", una: "Você tem uma única chance por dia.",
      cr: "Contrarrelógio", cr_lead: "2 minutos para somar todos os pontos que puder.",
      cr_paso: "Te mandaram um Contrarrelógio: 2 minutos para somar todos os pontos que puder.",
      cr_modo: "Você joga sozinho contra o relógio. Cada palavra válida soma e você passa para a próxima letra, mesmo se alguma estiver errada.",
      jugar: "Jogar", otros: "Ver outros jogos", app: "Abrir no app", falta: "Escreva seu nome para jogar.", seguir: "Continuar",
      nombre_duelo: "Qual é o seu nome? Quem receber o duelo vai ver.",
    },
    de: {
      supera: "Schaffst du mehr als {n} Punkte?", supera_1: "Schaffst du mehr als 1 Punkt?", desafio: "Tagesherausforderung",
      desafio_lead: "Die Herausforderung von heute: derselbe Buchstabe und dieselben Kategorien für alle.",
      desafio_paso: "Dir wurde die Herausforderung von heute geschickt: derselbe Buchstabe und dieselben Kategorien für alle.", termino: "Diese Herausforderung ist schon vorbei",
      termino_lead: "Es war die vom {dia}, mit {n} Punkten. Die von heute ist neu: Spielst du sie?", termino_lead_sin: "Es war die vom {dia}. Die von heute ist neu: Spielst du sie?",
      cats: "{n} Kategorien.", una: "Du hast nur einen Versuch pro Tag.", cr: "Zeitrennen", cr_lead: "2 Minuten, um so viele Punkte wie möglich zu holen.",
      cr_paso: "Dir wurde ein Zeitrennen geschickt: 2 Minuten, um so viele Punkte wie möglich zu holen.",
      cr_modo: "Du spielst allein gegen die Uhr. Jedes gültige Wort zählt und es geht mit dem nächsten Buchstaben weiter, auch wenn etwas falsch ist.", jugar: "Spielen",
      otros: "Andere Spiele ansehen", app: "In der App öffnen", falta: "Gib deinen Namen ein, um zu spielen.", seguir: "Weiter",
      nombre_duelo: "Wie heißt du? Wer das Duell bekommt, sieht deinen Namen.",
    },
    fr: {
      supera: "Tu peux battre {n} points ?", supera_1: "Tu peux battre 1 point ?", desafio: "Défi du jour",
      desafio_lead: "Le défi d'aujourd'hui : la même lettre et les mêmes catégories pour tout le monde.",
      desafio_paso: "On t'a envoyé le défi d'aujourd'hui : la même lettre et les mêmes catégories pour tout le monde.", termino: "Ce défi est déjà terminé",
      termino_lead: "C'était celui du {dia}, avec {n} points. Celui d'aujourd'hui est nouveau : tu le joues ?",
      termino_lead_sin: "C'était celui du {dia}. Celui d'aujourd'hui est nouveau : tu le joues ?", cats: "{n} catégories.", una: "Tu n'as qu'un seul essai par jour.", cr: "Contre-la-montre",
      cr_lead: "2 minutes pour faire le plus de points possible.", cr_paso: "On t'a envoyé un Contre-la-montre : 2 minutes pour faire le plus de points possible.",
      cr_modo: "Tu joues seul contre le chrono. Chaque mot valide compte et tu passes à la lettre suivante, même s'il y a une erreur.", jugar: "Jouer", otros: "Voir les autres jeux",
      app: "Ouvrir dans l'app", falta: "Écris ton nom pour jouer.", seguir: "Continuer", nombre_duelo: "Comment tu t'appelles ? La personne qui reçoit le duel verra ton nom.",
    },
    it: {
      supera: "Riesci a superare {n} punti?", supera_1: "Riesci a superare 1 punto?", desafio: "Sfida del giorno",
      desafio_lead: "La sfida di oggi: la stessa lettera e le stesse categorie per tutti.", desafio_paso: "Ti hanno mandato la sfida di oggi: la stessa lettera e le stesse categorie per tutti.",
      termino: "Questa sfida è già finita", termino_lead: "Era quella del {dia}, con {n} punti. Quella di oggi è nuova: la giochi?",
      termino_lead_sin: "Era quella del {dia}. Quella di oggi è nuova: la giochi?", cats: "{n} categorie.", una: "Hai un solo tentativo al giorno.", cr: "Contro il tempo",
      cr_lead: "2 minuti per fare più punti possibile.", cr_paso: "Ti hanno mandato un Contro il tempo: 2 minuti per fare più punti possibile.",
      cr_modo: "Giochi da solo contro il tempo. Ogni parola valida conta e passi alla lettera successiva, anche se qualcuna è sbagliata.", jugar: "Gioca", otros: "Vedi altri giochi",
      app: "Apri nell'app", falta: "Scrivi il tuo nome per giocare.", seguir: "Continua", nombre_duelo: "Come ti chiami? Lo vedrà chi riceve il duello.",
    },
  };
  function tx(k, v) {
    var s = (TEXTOS[state.lang] || TEXTOS.es)[k] || TEXTOS.es[k] || k;
    if (window.APP && APP.tu) s = APP.tu(s);
    Object.keys(v || {}).forEach(function (x) { s = s.split("{" + x + "}").join(String(v[x])); });
    return s;
  }

  // ---------- Lo que vino en el link ----------
  function puntaje(v) { return v != null && /^\d{1,4}$/.test(v) ? parseInt(v, 10) : null; }
  function fecha(v) {
    if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
    var d = new Date(v + "T12:00:00Z");
    return !isNaN(d) && d.toISOString().slice(0, 10) === v ? v : null;
  }
  var llegada = null;
  try {
    var q = new URL(window.__llegada || location.href).searchParams;
    if (q.has("desafio")) llegada = { tipo: "desafio", n: puntaje(q.get("desafio")), dia: fecha(q.get("dia")) };
    else if (q.has("contrarreloj")) llegada = { tipo: "contrarreloj", n: puntaje(q.get("contrarreloj")) };
  } catch (e) { llegada = null; }

  // ---------- Abrir en la app ----------
  // Android: siempre (intent:// con respaldo a Google Play). iPhone: solo dentro del navegador de Instagram, Facebook o
  // TikTok, donde no andan los Universal Links ni aparece el cartel de Apple; en Safari ya está ese cartel.
  // (Detección propia: isInAppBrowser de jugar.html decide el aviso de Google y mira otras apps, como WhatsApp.)
  var ua = navigator.userAgent || "";
  var esAndroid = /android/i.test(ua);
  var esIphone = !esAndroid && /iPhone|iPad|iPod/i.test(ua);
  var enRedSocial = /Instagram|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview|TikTok/i.test(ua);
  var APP_STORE = "https://apps.apple.com/app/id6820982794";
  var puedeAbrirApp = function () { return !instalada && (esAndroid || (esIphone && enRedSocial)); };
  // El rótulo con el ícono de la app (todo armado con nodos, nada como HTML).
  function rotular(a) {
    a.textContent = "";
    var img = document.createElement("img");
    img.src = "/icons/apple-touch-icon.png?v=2";
    img.alt = "";
    a.appendChild(img);
    a.appendChild(document.createTextNode(tx("app")));
  }
  function hrefApp(query) { return esAndroid ? linkApp(query) : "tuttifrutti://jugar" + query; }
  var instalada = window.matchMedia && window.matchMedia("(display-mode: standalone)").matches;
  function linkApp(query) {
    var tienda = "https://play.google.com/store/apps/details?id=com.tuttipuntofrutti.app&referrer=" + encodeURIComponent("utm_source=web&utm_medium=abrir_en_app");
    return "intent://jugar" + query + "#Intent;scheme=tuttifrutti;package=com.tuttipuntofrutti.app;S.browser_fallback_url=" + encodeURIComponent(tienda) + ";end";
  }

  // ---------- La pantalla ----------
  var pantalla = document.getElementById("screen-llegada");
  var actual = null;
  function $(id) { return document.getElementById(id); }
  function nombreGuardado() { return ($("playerName").value || "").trim(); }

  function mostrar(op) {
    if (!pantalla) return false;
    actual = op;
    var hoy = dayKey(), titulo, lead, modo = "";
    if (op.tipo === "contrarreloj") {
      $("llegadaIcono").innerHTML = iconSvg("stopwatch");
      titulo = op.n ? tx(op.n === 1 ? "supera_1" : "supera", { n: op.n }) : tx("cr");
      lead = op.n ? tx("cr_paso") : tx("cr_lead");
      modo = tx("cr_modo");
    } else {
      $("llegadaIcono").innerHTML = iconSvg("sun");
      var vencido = op.dia && op.dia < hoy;
      if (vencido) {
        titulo = tx("termino");
        lead = op.n ? tx("termino_lead", { dia: formatDayLabel(op.dia), n: op.n }) : tx("termino_lead_sin", { dia: formatDayLabel(op.dia) });
      } else if (op.n && (!op.dia || op.dia === hoy)) {
        titulo = tx(op.n === 1 ? "supera_1" : "supera", { n: op.n });
        lead = tx("desafio_paso");
      } else {
        // Sin puntaje, o con una fecha que acá todavía no llegó (otro huso horario): el desafío de hoy, sin comparar.
        titulo = tx("desafio");
        lead = tx("desafio_lead");
      }
      var ch = getDailyChallenge();
      modo = ch.mode === "clasico"
        ? dailyModeText(ch, "desc")
        : tx("cats", { n: ch.categories.length }) + " " + dailyModeText(ch, "desc") + " " + tx("una");
      modo = "\u0001" + dailyModeTitle(ch) + ".\u0002 " + modo;
    }
    $("llegadaTitulo").textContent = titulo;
    $("llegadaLead").textContent = lead;
    // El nombre del modo en negrita, siempre como texto (nada de lo que vino en el link pasa por acá).
    var m = $("llegadaModo");
    m.textContent = "";
    var partes = modo.split("\u0002");
    if (partes.length === 2) {
      var b = document.createElement("strong");
      b.textContent = partes[0].replace("\u0001", "");
      m.appendChild(b);
      m.appendChild(document.createTextNode(partes[1]));
    } else m.textContent = modo;
    $("llegadaJugar").textContent = tx("jugar");
    $("llegadaOtros").textContent = tx("otros");
    var nombre = $("llegadaNombre");
    nombre.value = nombreGuardado();
    nombre.placeholder = t("player_name_placeholder");
    $("llegadaFalta").style.display = "none";
    var app = $("llegadaApp");
    if (op.query && puedeAbrirApp()) {
      app.href = hrefApp(op.query);
      rotular(app);
      app.style.display = "";
    } else app.style.display = "none";
    showScreen("screen-llegada");
    window.scrollTo(0, 0);
    return true;
  }

  function guardarNombre(n) {
    $("playerName").value = n;
    state.playerName = n.slice(0, 30);
    try { localStorage.setItem("tuttifruti_playerName", state.playerName); } catch (e) { /* sin almacenamiento */ }
    if (typeof checkCanPlay === "function") checkCanPlay();
  }

  window.appLlegadaJugar = function () {
    var input = $("llegadaNombre"), n = input.value.trim();
    if (!n) { $("llegadaFalta").textContent = tx("falta"); $("llegadaFalta").style.display = ""; input.focus(); return; }
    guardarNombre(n);
    getAudioCtx();
    if (actual && actual.tipo === "contrarreloj") {
      markHowToSeen("streak");
      setMode("streak");
      beginGame({ howtoDone: true });
      return;
    }
    markHowToSeen("daily");
    if (getTodayDaily()) { openDaily(); return; }
    startDaily();
  };
  window.appLlegadaOtros = function () { goToLobby(); window.scrollTo(0, 0); };

  // El desafío del inicio sin nombre: esta misma pantalla, sin puntaje.
  var abrirDesafioAntes = window.openDaily;
  if (typeof abrirDesafioAntes === "function") window.openDaily = function () {
    if (!getTodayDaily() && !nombreGuardado() && mostrar({ tipo: "desafio", n: null, dia: null, query: "?desafio" })) return;
    return abrirDesafioAntes.apply(this, arguments);
  };

  // El duelo sin nombre: una ventanita con el campo (el alert dejaba el campo lejos y sin teclado en iPhone).
  var dueloAntes = window.openDuelCreate;
  if (typeof dueloAntes === "function") window.openDuelCreate = function (target) {
    if (nombreGuardado() || !APP.abrirHoja) return dueloAntes.apply(this, arguments);
    var args = arguments;
    var hoja = APP.abrirHoja('<h2></h2><input type="text" maxlength="30" autocomplete="nickname" class="llegada-hoja-nombre">' +
      '<button type="button" class="btn btn-primary btn-block" data-seguir></button>', "llegada-hoja");
    hoja.tarjeta.querySelector("h2").textContent = tx("nombre_duelo");
    var input = hoja.tarjeta.querySelector("input"), boton = hoja.tarjeta.querySelector("[data-seguir]");
    input.placeholder = t("player_name_placeholder");
    boton.textContent = tx("seguir");
    function seguir() { var n = input.value.trim(); if (!n) { input.focus(); return; } guardarNombre(n); hoja.cerrar(); dueloAntes.apply(window, args); }
    boton.addEventListener("click", seguir);
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") seguir(); });
    input.focus();
  };

  // Al tocar "Abrir en la app". En iPhone no hay respaldo como el de intent://: si en 2,5 s la página sigue a la vista
  // (la app no se abrió), se va a la App Store. Si la página se oculta o pierde el foco (se abrió la app, o el iPhone
  // muestra "¿Abrir en tutti.frutti?"), no se hace nada más.
  document.addEventListener("click", function (e) {
    var boton = e.target && e.target.closest && e.target.closest("[data-abrir-app]");
    if (!boton) return;
    var tipo = boton.getAttribute("data-abrir-app") || (actual ? actual.tipo : "otro");
    if (window.APP && APP.evento) APP.evento("abrir_en_app", { tipo: tipo, sistema: esAndroid ? "android" : "ios" });
    if (esAndroid) return; // el intent:// ya tiene su respaldo
    var espera = setTimeout(function () {
      quitar();
      if (!document.hidden) location.href = APP_STORE;
    }, 2500);
    function cancelar() { clearTimeout(espera); quitar(); }
    function alVerse() { if (document.hidden) cancelar(); }
    function quitar() {
      document.removeEventListener("visibilitychange", alVerse);
      window.removeEventListener("pagehide", cancelar);
      window.removeEventListener("blur", cancelar);
    }
    document.addEventListener("visibilitychange", alVerse);
    window.addEventListener("pagehide", cancelar);
    window.addEventListener("blur", cancelar);
  });

  // ---------- El mismo botón en la invitación a un duelo y en la sala ----------
  // (27/12/2026) Abrir un link de duelo (?duelo=ID) o de sala (?room=CÓDIGO) dentro de Instagram, Facebook o TikTok en
  // iPhone, o en Android, también ofrece seguir en la app. Va debajo de los botones de siempre, que no cambian.
  function botonApp(id, tipo, query, despuesDe) {
    var a = $(id);
    if (!puedeAbrirApp() || !despuesDe) { if (a) a.remove(); return null; }
    if (!a) {
      a = document.createElement("a");
      a.id = id;
      a.className = "btn btn-secondary btn-block llegada-app";
      a.rel = "noopener";
      a.setAttribute("data-abrir-app", tipo);
      despuesDe.insertAdjacentElement("afterend", a);
    }
    a.href = hrefApp(query);
    rotular(a);
    a.style.display = "";
    return a;
  }
  var duelo = /^[A-Za-z0-9]{10}$/;
  var pantallaAntes = window.showScreen;
  if (typeof pantallaAntes === "function") window.showScreen = function (id) {
    var r = pantallaAntes.apply(this, arguments);
    if (id === "screen-duel-intro") {
      var d = state.pendingDuel && state.pendingDuel.id;
      // Entre "Volver al lobby" y "Aceptar el desafío": en el teléfono la fila va de abajo hacia arriba (column-reverse),
      // así que queda justo debajo de Aceptar.
      var fila = document.querySelector("#screen-duel-intro .actions-row .secondary");
      if (d && duelo.test(d)) botonApp("dueloApp", "duelo", "?duelo=" + d, fila);
      else botonApp("dueloApp", "duelo", "", null);
    }
    return r;
  };
  try {
    var sala = new URL(window.__llegada || location.href).searchParams.get("room");
    if (sala && /^[A-Za-z0-9]{4,8}$/.test(sala)) {
      sala = sala.toUpperCase();
      var a = botonApp("salaApp", "sala", "?room=" + sala, $("joinCodeInput"));
      // Si cambian el código a mano, el botón ya no corresponde.
      if (a) $("joinCodeInput").addEventListener("input", function () { a.style.display = this.value.trim().toUpperCase() === sala ? "" : "none"; });
    }
  } catch (e) { /* link raro: sin botón */ }

  // ---------- Al llegar con el link ----------
  if (llegada) {
    var query = llegada.tipo === "contrarreloj"
      ? "?contrarreloj" + (llegada.n != null ? "=" + llegada.n : "")
      : "?desafio" + (llegada.n != null ? "=" + llegada.n : "") + (llegada.dia ? "&dia=" + llegada.dia : "");
    llegada.query = query;
    // Las estadísticas (analytics.js) cargan después de este archivo: el aviso sale cuando terminó de cargar la página.
    var avisar = function () { if (window.APP && APP.evento) APP.evento("abrir_link", { tipo: llegada.tipo, desde: "web", con_puntaje: llegada.n != null ? 1 : 0 }); };
    if (document.readyState === "complete") avisar(); else window.addEventListener("load", avisar, { once: true });
    if (llegada.tipo === "desafio" && getTodayDaily()) openDaily(); // ya lo jugó: su resultado, como siempre
    else mostrar(llegada);
  }
})();
