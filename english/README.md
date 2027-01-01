# Lumennk English

Curso de inglés en español, de A1 a C1, en un solo archivo: `index.html`. Ábrelo con doble clic o súbelo a cualquier alojamiento estático. No necesita servidor, cuenta ni conexión, y no usa inteligencia artificial: todo el contenido está escrito de antemano y las respuestas se corrigen con reglas.

## Modificar la aplicación

`index.html` se genera a partir de `src/`. No lo edites a mano.

- `node english/construir.mjs` genera el archivo.
- `node english/construir.mjs --revisar` comprueba que está al día.
- `node --test test/english.test.js` valida contenido, corrector, copias de seguridad y archivo final.

| Ruta | Contenido |
|---|---|
| `src/contenido/a1.txt` a `c1.txt` | Ocho unidades por nivel |
| `src/contenido/extra.txt` | Prueba de ubicación, verbos irregulares, falsos amigos, pares parecidos, sonidos y diccionario adicional |
| `src/js/` | Código, unido en orden alfabético |
| `src/estilos.css`, `src/plantilla.html`, `src/iconos.json`, `src/fuentes/` | Presentación |

### Formato de una unidad

```
# a1-1|Título|Objetivo|icono
@v                     inglés|clase|español|ejemplo con la *palabra* marcada|traducción
@g Título              p párrafo · t cabecera|de|tabla · r fila|de|tabla · x ejemplo|traducción · ! mal|bien|motivo
@q                     pregunta con ___|correcta;incorrecta;incorrecta|explicación
@s                     frase|traducción|otra forma válida;otra
@d Título|Personaje    A frase|traducción · + respuesta correcta|traducción · - respuesta incorrecta|explicación
@r Título              párrafos · ? pregunta|correcta;incorrecta|explicación
@w consigna|mínimo de palabras|requisito=expresión regular;…
m texto modelo
```

Cada elemento va en su propia línea. La primera opción siempre es la correcta; la aplicación las mezcla.

## Datos

El progreso se guarda en `localStorage` (`lumennk-english`), en ese navegador. Perfil > Ajustes permite exportarlo e importarlo.

La voz y el reconocimiento son los del navegador. El reconocimiento puede enviar audio al fabricante del navegador; la aplicación lo avisa antes de usarlo y siempre ofrece autoevaluación.

## Publicidad

No hay anuncios. `LumennkAds.registra({ nombre, inicia, pinta })` conecta un proveedor futuro (ver `src/js/10-anuncios.js`). Los espacios `inicio` y `resultado` permanecen ocultos hasta entonces. Quien lo conecte debe gestionar el consentimiento en `inicia()` y revisar las normas sobre publicidad a menores.

## Licencias de terceros

Poppins y Atkinson Hyperlegible: SIL Open Font License 1.1. Iconos de Lucide: ISC.
