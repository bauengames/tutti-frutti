/* tutti.frutti · Google Analytics (GA4) con Consent Mode v2.
   - En el Espacio Económico Europeo, el Reino Unido y Suiza todo arranca denegado hasta que la
     persona elige en el aviso de Google (Privacidad y mensajes de AdSense). Para que ese aviso
     actualice el consentimiento, en AdSense tiene que estar activado el modo de consentimiento.
   - En el resto del mundo arranca habilitado; si la persona toca "Rechazar" en nuestro banner
     (cookie-consent.js), se pasa a denegado.
   Se carga antes que cookie-consent.js y que AdSense. */
(function () {
  var GA_ID = "G-ZVYPER2DH4";
  var CONSENT_REGIONS = [
    "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE",
    "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
    "IS", "LI", "NO", "GB", "CH",
  ];

  // (26/12/2026) La dirección con la que se llegó, con sus marcas de campaña. En /jugar el juego limpia la dirección
  // (history.replaceState) antes de que cargue este archivo, así que jugar.html la guarda al empezar (window.__llegada).
  // Los links de las fichas traen de=ficha_desafio: se pasa como fuente "ficha", medio "compartir", campaña "desafio",
  // salvo que el link ya traiga sus utm_*.
  function llegada() {
    var href = window.__llegada || location.href;
    try {
      var u = new URL(href), de = u.searchParams.get("de"), m = de && /^([a-z0-9]{1,20})_([a-z0-9_]{1,40})$/.exec(de);
      if (m && !u.searchParams.has("utm_source")) {
        u.searchParams.set("utm_source", m[1]);
        u.searchParams.set("utm_medium", "compartir");
        u.searchParams.set("utm_campaign", m[2]);
      }
      return u.toString();
    } catch (e) { return href; }
  }

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;

  gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied",
    wait_for_update: 500,
    region: CONSENT_REGIONS,
  });
  gtag("consent", "default", {
    ad_storage: "granted",
    ad_user_data: "granted",
    ad_personalization: "granted",
    analytics_storage: "granted",
  });

  gtag("js", new Date());
  gtag("config", GA_ID, { page_location: llegada() });

  var script = document.createElement("script");
  script.async = true;
  script.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;
  document.head.appendChild(script);
})();
