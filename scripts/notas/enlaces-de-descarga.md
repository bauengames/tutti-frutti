# Enlaces de descarga (/app, /ig, /tt)

Página: `app.html` (a mano, fuera del generador y del mapa del sitio, `noindex`). Rutas `/ig` y `/tt`: `netlify.toml`.
Imagen para compartir: `og/og-app.jpg`, hecha con `scripts/assets/og-app.html` (1200 x 630).

| Dirección | `source` | Uso |
|---|---|---|
| tuttipuntofrutti.com/app | `direct` | general |
| tuttipuntofrutti.com/ig | `instagram` | Instagram |
| tuttipuntofrutti.com/tt | `tiktok` | TikTok |

Campaña: `?campaign=carpincho01`. Solo a-z, 0-9, `-` y `_`, hasta 30; las mayúsculas pasan a minúsculas y lo demás se
saca. Si no hay `campaign`, vale `utm_campaign`.

## Eventos (GA4, medición G-ZVYPER2DH4)

| Evento | Cuándo | `destination` |
|---|---|---|
| `download_page_view` | visita a la página | no lleva |
| `store_redirect` | intento automático de ir a la tienda | `app_store` o `google_play` |
| `store_click` | toque en el botón de una tienda | `app_store` o `google_play` |
| `play_web_click` | toque en "Jugar desde el navegador" | `web` |

Todos llevan `source` (instagram, tiktok, direct) y `platform` (ios, android, desktop). `campaign` va solo si vino en el
link. Ninguno es una descarga: las instalaciones reales salen de App Store Connect y Play Console.

- Visita repetida (volver atrás o recargar dentro de la media hora, misma pestaña): ni visita ni redirección de nuevo.
- Robots de vista previa y buscadores: ven la página, sin estadísticas ni redirección.
- `page_view` automático de GA4: sale aparte, con utm_source / utm_medium / utm_campaign puestos por la página
  (sin campaña, `bio`). `/app` sin campaña no lleva utm.
- Cookies rechazadas, o Europa antes de elegir: los eventos salen sin cookies (modo de consentimiento).
- La redirección espera a Analytics como mucho 2,5 s (`ESPERA`). Con 3G muy lento o bloqueadores se va sin registrar.

## Tiendas

- Google Play: `utm_source`, `utm_medium`, `utm_campaign` sueltas y también dentro de `referrer` (Install Referrer).
- App Store: falta el código de proveedor. Se pone en `APPLE_PT`, en `app.html`; desde ahí el link lleva
  `pt=…&ct=ig-carpincho01&mt=8` (`ig`, `tt` o `app`, más la campaña; `ct` admite hasta 30 caracteres).
