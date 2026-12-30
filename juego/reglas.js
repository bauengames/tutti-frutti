/* tutti.frutti · web · reglas del online iguales a las de la app (app-reglas.js, 8/11).
   1. ¡Basta! online: antes se podía cantar apenas empezaba la ronda y se cortaba para todos. Ahora se canta con todas
      las categorías completas o pasados 30 segundos (o la mitad del reloj, si es más corto). Mientras tanto el botón
      se ve apagado y, si lo tocás, te dice cuánto falta.
   2. Revisión online: esperaba el "Listo" de todos sin reloj; alguien conectado que no tocaba nada la trababa. Ahora
      se cierra sola 2 minutos después de que todos menos uno tocaron "Listo" (1/12, igual que la app; antes eran
      3 minutos desde el principio y entre amigos no alcanzaba para leer todo).
   Se carga al final: su ¡Basta! es el primero que se ejecuta. */
(function () {
  var TEXTOS = {
    es: { basta_espera: "Completá todas las categorías para cantar ¡Basta! (o esperá {n} s)", solo_vos: "Los demás ya están listos. La revisión se cierra en {n} s", revision_cierra: "La revisión se cierra sola en {n} s" },
    en: { basta_espera: "Fill in every category to call Stop! (or wait {n} s)", solo_vos: "Everyone else is done. Review closes in {n} s", revision_cierra: "Review closes by itself in {n} s" },
    pt: { basta_espera: "Preencha todas as categorias para gritar Basta! (ou espere {n} s)", solo_vos: "Os outros já terminaram. A revisão fecha em {n} s", revision_cierra: "A revisão fecha sozinha em {n} s" },
    de: {
      basta_espera: "Fülle alle Kategorien aus, um Stopp! zu rufen (oder warte {n} s)", solo_vos: "Die anderen sind fertig. Die Prüfung schließt sich in {n} s",
      revision_cierra: "Die Prüfung schließt sich in {n} s",
    },
    fr: {
      basta_espera: "Remplis toutes les catégories pour dire Stop ! (ou attends {n} s)", solo_vos: "Les autres ont fini. La vérification se ferme dans {n} s",
      revision_cierra: "La vérification se ferme dans {n} s",
    },
    it: {
      basta_espera: "Completa tutte le categorie per dire Stop! (o aspetta {n} s)", solo_vos: "Gli altri hanno finito. La revisione si chiude tra {n} s",
      revision_cierra: "La revisione si chiude da sola tra {n} s",
    },
  };
  function tx(k, v) {
    var s = (TEXTOS[state.lang] || TEXTOS.es)[k] || TEXTOS.es[k];
    if (APP.tu) s = APP.tu(s);
    return v ? s.replace(/\{(\w+)\}/g, function (m, n) { return v[n] !== undefined ? v[n] : m; }) : s;
  }
  function esc(s) { return escapeHtml(String(s == null ? "" : s)); }
  function aviso(texto) {
    var stack = document.getElementById("toastStack");
    if (!stack) return;
    var el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = "<span><strong>" + esc(texto) + "</strong></span>";
    stack.appendChild(el);
    setTimeout(function () { el.classList.add("out"); }, 2600);
    setTimeout(function () { el.remove(); }, 3100);
  }
  function casillas() {
    return Array.prototype.filter.call(document.querySelectorAll("#catGrid input"), function (i) { return !i.disabled && i.offsetParent; });
  }
  function vacias() { return casillas().filter(function (i) { return !i.value.trim(); }).length; }

  // ---------- 1. ¡Basta! online ----------
  var MIN_BASTA = 30;
  function esperaBasta() {
    // Segundos que faltan para poder cantar ¡Basta! con casillas vacías (0 = ya se puede).
    var sala = state.room;
    if (!state.online || !sala || typeof sala.roundStartAt !== "number" || typeof serverNow !== "function") return 0;
    var minimo = sala.roundTimed === false || !state.duration ? MIN_BASTA : Math.min(MIN_BASTA, Math.floor(state.duration / 2));
    var pasados = (serverNow() - sala.roundStartAt - (typeof ROUND_INTRO_MS === "number" ? ROUND_INTRO_MS : 0)) / 1000;
    return Math.max(0, Math.ceil(minimo - pasados));
  }
  function bastaPermitido() { return !state.online || vacias() === 0 || esperaBasta() === 0; }
  function marcarBoton() {
    var b = document.querySelector("#bastaWrap .basta");
    if (!b) return;
    var juego = document.getElementById("screen-game");
    var apagado = !!(state.online && juego && juego.classList.contains("active") && !bastaPermitido());
    b.classList.toggle("basta-espera", apagado);
  }
  setInterval(marcarBoton, 400);
  document.addEventListener("input", function (e) { if (e.target && e.target.closest && e.target.closest("#catGrid")) marcarBoton(); }, true);

  var bastaAntes = window.onBastaTap;
  if (typeof bastaAntes === "function") window.onBastaTap = function () {
    try {
      if (state.online && !bastaPermitido()) {
        aviso(tx("basta_espera", { n: esperaBasta() }));
        var b = document.querySelector("#bastaWrap .basta");
        if (b) { b.classList.remove("basta-niega"); void b.offsetWidth; b.classList.add("basta-niega"); }
        if (typeof vibrate === "function") vibrate(40);
        return;
      }
    } catch (e) { console.error("reglas", e); }
    return bastaAntes.apply(this, arguments);
  };

  // ---------- 2. Revisión online que se cierra sola ----------
  // (1/12, Augusto: "jugando con amigos, el tiempo de revisión se nos pasaba muy rápido y no llegábamos a ver todo")
  // Antes eran 180 s desde que empezaba la revisión, aunque estuvieran todos leyendo. Ahora no hay reloj mientras
  // revisan; arranca recién cuando todos menos uno tocaron "Listo" (el que queda tiene 2 minutos, así nadie traba la
  // sala). Contra Frutibot, solo, no hay reloj. La cuenta la ven todos (cada uno la mide desde que vio el último
  // "Listo"); la cierra quien creó la sala. Los desconectados no cuentan (connectedPlayerIds de jugar.html).
  var REVISION_MAX = 120;
  var cuentaId = null, desde = { clave: "", at: 0 };
  function faltan(sala) {
    var listos = ((sala.reviewReady || {})[sala.round]) || {};
    var ids = typeof connectedPlayerIds === "function" ? connectedPlayerIds(sala) : Object.keys(sala.players || {});
    ids = ids.filter(function (pid) { return pid !== sala.bot; });
    return { listos: ids.filter(function (pid) { return listos[pid]; }).length, quedan: ids.filter(function (pid) { return !listos[pid]; }) };
  }
  function revisarReloj() {
    var sala = state.room, el = document.getElementById("reviewReadyStatus");
    var nota = document.getElementById("rgCierre");
    var activa = state.online && sala && sala.status === "review" &&
      document.getElementById("screen-review") && document.getElementById("screen-review").classList.contains("active");
    var f = activa ? faltan(sala) : null;
    var corre = f && f.listos >= 1 && f.quedan.length === 1;
    if (!corre) { if (nota) nota.remove(); if (!activa) { clearInterval(cuentaId); cuentaId = null; } desde = { clave: "", at: 0 }; return; }
    var clave = state.roomCode + ":" + sala.round + ":" + f.quedan[0];
    if (desde.clave !== clave) desde = { clave: clave, at: serverNow() };
    var quedan = Math.max(0, Math.ceil(REVISION_MAX - (serverNow() - desde.at) / 1000));
    if (!nota && el) { nota = document.createElement("p"); nota.id = "rgCierre"; nota.className = "hint rg-cierre"; el.parentNode.insertBefore(nota, el.nextSibling); }
    if (nota) nota.textContent = tx(f.quedan[0] === state.playerId ? "solo_vos" : "revision_cierra", { n: quedan });
    if (quedan <= 0 && state.isHost && !state.reviewFinalizing && typeof hostFinalizeReview === "function") hostFinalizeReview(sala.round);
  }
  var salaAntes = window.handleRoomUpdate;
  if (typeof salaAntes === "function") window.handleRoomUpdate = function () {
    var r = salaAntes.apply(this, arguments);
    try {
      revisarReloj();
      if (!cuentaId && state.online && state.room && state.room.status === "review") cuentaId = setInterval(revisarReloj, 1000);
    } catch (e) { console.error("reglas", e); }
    return r;
  };
})();
