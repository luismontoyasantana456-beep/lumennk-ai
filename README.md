# Lumennk AI

Plataforma de estudio que corre en tu computadora: tutor IA, investigación con publicaciones reales, simulacros calificados, documentos y progreso.

Hay tres formas de usarla: en tu computadora (esta guía), dentro de Claude (`claude/`) y en internet, con cuentas y cobro (`publica/`, guía en [PUBLICAR.md](PUBLICAR.md)). La app para Google Play está en `android/` (guía en [PLAY-STORE.md](PLAY-STORE.md)).

## Abrirla

1. Instala [Node.js](https://nodejs.org/es/download) (versión LTS, 22.13 o posterior).
2. Descomprime esta carpeta.
3. Windows: doble clic en `Iniciar Lumennk (Windows).bat`. Mac: clic derecho en `Iniciar Lumennk (Mac y Linux).command` y elige Abrir.
4. El navegador abre **http://localhost:4321**. Deja abierta la ventana negra mientras la uses.
5. Crea tu cuenta y, en **Ajustes**, pega tu clave de IA. Se crea en [platform.claude.com](https://platform.claude.com/settings/keys) y la cuenta necesita saldo: cada respuesta tiene costo.

Desde una terminal: `npm ci` y después `npm run abrir`.

## Cómo evita inventar fuentes

- Las publicaciones se buscan en OpenAlex, Crossref, Europe PMC, arXiv y DOAJ. Autores, fechas, DOI y enlaces se muestran tal como los entregan esas bases; el modelo no los escribe.
- El modelo solo recibe los resúmenes encontrados y cita por número. El servidor elimina cualquier cita que no corresponda a una fuente recuperada y cualquier enlace o DOI ajeno.
- Límite: esto garantiza que la publicación existe, no que la interpretación sea perfecta. Se trabaja con resúmenes, no con textos completos. Abre la fuente antes de citarla en un trabajo.

## Seguridad y privacidad

- La clave de IA queda en el servidor (`data/config.json`, o la variable `ANTHROPIC_API_KEY`) y nunca se envía al navegador.
- El servidor solo acepta conexiones de esta computadora. Las contraseñas se guardan con scrypt y cada estudiante ve únicamente sus datos.
- Los datos están en la carpeta `data/`, sin cifrar: quien tenga acceso a tu usuario de la computadora puede leerlos. No compartas esa carpeta.
- Se envía a la IA lo que escribes y los documentos que uses. A las bases académicas solo llegan las palabras de búsqueda.

## Opciones (variables de entorno)

`PORT` (4321), `LUMENNK_DATA` (carpeta de datos), `LUMENNK_MODEL` (`claude-opus-5-6`), `ANTHROPIC_API_KEY`, `OPENALEX_API_KEY` (opcional, amplía el límite de OpenAlex).

## Pruebas

`npm test`

## Lumennk English

En `english/` hay una aplicación independiente para aprender inglés, sin IA y en un solo archivo. Ver [english/README.md](english/README.md).
