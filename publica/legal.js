// Aviso de privacidad y términos. Son un punto de partida: conviene que los revise una persona abogada antes de cobrar.
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const page = (title, body) => `<!DOCTYPE html><html lang="es-MX"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}. Lumennk AI</title><link rel="icon" href="/img/camaron.png"><link rel="stylesheet" href="/fuentes.css"><link rel="stylesheet" href="/base.css"><link rel="stylesheet" href="/sitio.css"></head><body><main class="legal"><p><a href="/">Volver a Lumennk</a></p><h1>${title}</h1>${body}</main></body></html>`;
const who = (s) => esc(s.owner || 'Quien administra Lumennk AI');

export const privacy = (s) => page('Aviso de privacidad', `
<p>${who(s)} es responsable de los datos personales que se tratan en Lumennk AI. Contacto: ${esc(s.contact)}.</p>
<h2>Qué datos guardamos</h2><p>Tu correo, nombre y nivel de estudios; tu contraseña en forma cifrada irreversible; tus conversaciones, investigaciones, simulacros, resultados y documentos; el registro de tus pagos (número, monto y fecha) los reportes que envíes sobre respuestas de la IA y cuánto usas la IA. Guardamos una huella de tu correo y de tu red, no la dirección de red, para que la prueba gratis se use una sola vez. No vemos los datos de tu tarjeta.</p>
<h2>Para qué los usamos</h2><p>Para darte el servicio, guardar tu avance, cobrar tu plan, evitar abusos y atender tus solicitudes. No los vendemos ni los usamos para publicidad.</p>
<h2>Quién más los recibe</h2><ul><li>Anthropic, en Estados Unidos: recibe tu nombre, nivel, mensajes y los documentos que elijas para generar las respuestas de la IA.</li><li>Mercado Pago, si pagas en el sitio web: recibe tu correo y procesa tu pago.</li><li>Google Play, si compras en la app de Android: procesa tu pago y recibe un código que identifica tu cuenta sin mostrar tu correo.</li><li>El servicio de alojamiento donde funciona este sitio.</li><li>Las bases académicas (OpenAlex, Crossref, Europe PMC, arXiv y DOAJ) reciben solo palabras de búsqueda.</li></ul>
<h2>Menores de edad</h2><p>Si tienes menos de 18 años, usa Lumennk con permiso de tu madre, padre o tutor. Ellos pueden pedir que se consulten o eliminen tus datos. No subas documentos con datos personales de otras personas.</p>
<h2>Tus derechos</h2><p>Puedes consultar y corregir tus datos en Ajustes, y <a href="/eliminar-cuenta">eliminar tu cuenta</a> con todo su contenido ahí mismo. Al eliminarla conservamos el registro de pagos sin tu nombre ni correo y la huella de la prueba gratis. Para cualquier otra solicitud de acceso, rectificación, cancelación u oposición escribe a ${esc(s.contact)}.</p>
<h2>Cookies</h2><p>Usamos una sola cookie, necesaria para mantener tu sesión. Dura 30 días.</p>
<h2>Cambios</h2><p>Si este aviso cambia, publicaremos aquí la versión nueva.</p>`);

export const terms = (s) => page('Términos de uso', `
<p>Lumennk AI es un servicio de ${who(s)}. Contacto: ${esc(s.contact)}.</p>
<h2>Qué es</h2><p>Una herramienta de estudio con inteligencia artificial. Quien responde no es una persona. La IA puede equivocarse: comprueba los datos importantes y abre las fuentes antes de citarlas. Lumennk no garantiza calificaciones ni sustituye a tus docentes.</p>
<h2>Quién puede usarlo</h2><p>Personas de 18 años o más, o menores con permiso de su madre, padre o tutor. Un menor necesita que esa persona adulta autorice el pago.</p>
<h2>Prueba y plan Pro</h2><p>La prueba gratis dura 10 minutos desde que te registras y es una por persona. Pro se compra en un solo pago al precio que ves antes de pagar, dura ${s.months} meses y no se renueva solo. Sus conversaciones no tienen límite de número ni de tiempo. Para evitar que programas automáticos saturen el servicio, se admiten hasta 40 peticiones cada 5 minutos y dos respuestas a la vez.</p>
<h2>Pagos y reembolsos</h2><p>El pago lo procesa el servicio que ves al momento de pagar. Si hubo un cobro duplicado o el servicio no funcionó, escribe a ${esc(s.contact)} para solicitar tu reembolso. Conservas los derechos que te da la ley de protección al consumidor.</p>
<h2>Uso responsable</h2><p>No uses Lumennk para dañar a otras personas, para suplantar a alguien, para hacer trampa en un examen en curso ni para generar contenido ilegal o sexual. Si una respuesta de la IA es ofensiva, peligrosa o incorrecta, usa «Reportar respuesta» debajo de ella y la revisaremos. Tu cuenta es personal. Podemos cerrar cuentas que incumplan estas reglas.</p>`);

export const erase = (s) => page('Eliminar tu cuenta de Lumennk AI', `
<p>Puedes eliminar tu cuenta y tus datos cuando quieras, desde la app o desde este sitio.</p>
<h2>Hazlo tú</h2><ol><li>Abre Lumennk y entra a tu cuenta.</li><li>Ve a <a href="/#ajustes">Ajustes</a>.</li><li>Toca «Eliminar mi cuenta», escribe tu correo y confirma. Se elimina en ese momento.</li></ol>
<h2>Si no puedes entrar</h2><p>Escribe a <a href="mailto:${esc(s.contact)}?subject=Eliminar%20mi%20cuenta%20de%20Lumennk">${esc(s.contact)}</a> desde el correo de tu cuenta y pide que la eliminemos.</p>
<h2>Qué se borra</h2><p>Tu correo, nombre, contraseña, conversaciones, investigaciones, simulacros, resultados, documentos, reportes y plan.</p>
<h2>Qué se conserva</h2><p>El registro de pagos sin tu nombre ni correo, por obligaciones fiscales, el gasto de IA sin tu identidad y una huella irreversible de tu correo para que la prueba gratis se use una sola vez.</p>
<p>Para borrar solo lo que estudiaste y conservar la cuenta, usa «Borrar todos mis datos» en Ajustes.</p>`);
