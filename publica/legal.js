// Aviso de privacidad y términos. Son un punto de partida: conviene que los revise una persona abogada antes de cobrar.
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const page = (title, body) => `<!DOCTYPE html><html lang="es-MX"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}. Lumennk AI</title><link rel="icon" href="/img/camaron.png"><link rel="stylesheet" href="/fuentes.css"><link rel="stylesheet" href="/base.css"><link rel="stylesheet" href="/sitio.css"></head><body><main class="legal"><p><a href="/">Volver a Lumennk</a></p><h1>${title}</h1>${body}</main></body></html>`;
const who = (s) => esc(s.owner || 'Quien administra Lumennk AI');

export const privacy = (s) => page('Aviso de privacidad', `
<p>${who(s)} es responsable de los datos personales que se tratan en Lumennk AI. Contacto: ${esc(s.contact)}.</p>
<h2>Qué datos guardamos</h2><p>Tu correo, nombre y nivel de estudios; tu contraseña en forma cifrada irreversible; tus conversaciones, investigaciones, simulacros, resultados y documentos; el registro de tus pagos (número, monto y fecha) y cuánto usas la IA. Guardamos una huella de tu correo y de tu red, no la dirección de red, para que la prueba gratis se use una sola vez. No vemos los datos de tu tarjeta.</p>
<h2>Para qué los usamos</h2><p>Para darte el servicio, guardar tu avance, cobrar tu plan, evitar abusos y atender tus solicitudes. No los vendemos ni los usamos para publicidad.</p>
<h2>Quién más los recibe</h2><ul><li>Anthropic, en Estados Unidos: recibe tu nombre, nivel, mensajes y los documentos que elijas para generar las respuestas de la IA.</li><li>Mercado Pago: recibe tu correo y procesa tu pago.</li><li>El servicio de alojamiento donde funciona este sitio.</li><li>Las bases académicas (OpenAlex, Crossref, Europe PMC, arXiv y DOAJ) reciben solo palabras de búsqueda.</li></ul>
<h2>Menores de edad</h2><p>Si tienes menos de 18 años, usa Lumennk con permiso de tu madre, padre o tutor. Ellos pueden pedir que se consulten o eliminen tus datos. No subas documentos con datos personales de otras personas.</p>
<h2>Tus derechos</h2><p>Puedes consultar y corregir tus datos en Ajustes, y eliminar tu cuenta con todo su contenido ahí mismo. Al eliminarla conservamos el registro de pagos sin tu nombre ni correo y la huella de la prueba gratis. Para cualquier otra solicitud de acceso, rectificación, cancelación u oposición escribe a ${esc(s.contact)}.</p>
<h2>Cookies</h2><p>Usamos una sola cookie, necesaria para mantener tu sesión. Dura 30 días.</p>
<h2>Cambios</h2><p>Si este aviso cambia, publicaremos aquí la versión nueva.</p>`);

export const terms = (s) => page('Términos de uso', `
<p>Lumennk AI es un servicio de ${who(s)}. Contacto: ${esc(s.contact)}.</p>
<h2>Qué es</h2><p>Una herramienta de estudio con inteligencia artificial. Quien responde no es una persona. La IA puede equivocarse: comprueba los datos importantes y abre las fuentes antes de citarlas. Lumennk no garantiza calificaciones ni sustituye a tus docentes.</p>
<h2>Quién puede usarlo</h2><p>Personas de 18 años o más, o menores con permiso de su madre, padre o tutor. Un menor necesita que esa persona adulta autorice el pago.</p>
<h2>Prueba y plan Pro</h2><p>La prueba gratis dura 10 minutos desde que te registras y es una por persona. Pro cuesta $${s.price} MXN en un solo pago, dura ${s.months} meses y no se renueva solo. Sus conversaciones no tienen límite de número ni de tiempo. Para evitar que programas automáticos saturen el servicio, se admiten hasta 40 peticiones cada 5 minutos y dos respuestas a la vez.</p>
<h2>Pagos y reembolsos</h2><p>El pago se hace en Mercado Pago. Si hubo un cobro duplicado o el servicio no funcionó, escribe a ${esc(s.contact)} para solicitar tu reembolso. Conservas los derechos que te da la ley de protección al consumidor.</p>
<h2>Uso responsable</h2><p>No uses Lumennk para dañar a otras personas, para suplantar a alguien, para hacer trampa en un examen en curso ni para generar contenido ilegal o sexual. Tu cuenta es personal. Podemos cerrar cuentas que incumplan estas reglas.</p>`);
