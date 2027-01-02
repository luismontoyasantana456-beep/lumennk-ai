# Ruta Toluca

Mundo abierto en 3D de Toluca y Metepec que corre en el navegador, sin instalar nada. Motor propio en WebGL2,
sin bibliotecas de terceros salvo `js/earcut.js`. La traza, las alturas, los árboles y el relieve salen de datos
públicos reales; las casas, las calles y los lugares se construyen con código al acercarte.

## Abrirlo en tu computadora

Los módulos de JavaScript necesitan un servidor, así que no basta con abrir el archivo:

```
cd toluca
python3 -m http.server 8000
```

y entra a `http://localhost:8000`. Opciones en la dirección: `?q=baja`, `media`, `alta` o `ultra`.

## Un solo archivo HTML

Para tener todo el juego en un archivo de unos 21 MB que se abre con doble clic, sin servidor ni internet:

```
npm i esbuild
node toluca/herramientas/unhtml.mjs Ruta-Toluca.html node_modules/esbuild/lib/main.js
```

## Qué hay en cada carpeta

| Ruta | Contenido |
| --- | --- |
| `js/render.js`, `cielo.js`, `sombreado.js`, `materiales.js`, `particulas.js` | Motor: sombras, oclusión, reflejos, dispersión atmosférica, nubes, texturas PBR, partículas en GPU, desenfoque de movimiento |
| `js/obrero.js`, `suelo.js`, `edificios.js`, `calle.js`, `arqui.js`, `jardines.js` | Construcción de la ciudad por bloques de 256 m, en segundo plano |
| `js/lugares.js`, `plazas.js`, `prepas.js`, `prepa2.js`, `templos.js`, `viaducto.js`, `pasos.js` | Lugares modelados a mano |
| `js/vehiculos.js`, `camiones.js`, `tren.js`, `trafico.js`, `fisica.js` | Vehículos, rutas de camión, tren, tránsito y manejo |
| `js/juego.js`, `interfaz.js`, `mapa.js`, `mando.js`, `sonido.js`, `destinos.js` | Juego, menús, mapa, controles y sonido |
| `datos/` | La ciudad empacada en imágenes PNG |
| `herramientas/` | Programas que generan `datos/` |

## Volver a generar los datos

Con Python 3 y `numpy scipy shapely pyproj rasterio pyarrow requests pillow`, dentro de `herramientas/ciudad/`:

1. `mkdir raw datos` y descargar las capas de Overture con `ov.py`, para la caja `-99.74 19.215 -99.545 19.345`:
   `python3 ov.py transportation segment raw/segment.pq -99.74 19.215 -99.545 19.345`, y lo mismo con
   `buildings building`, `buildings building_part` (como `bpart.pq`), `places place` (`places.pq`),
   `base infrastructure` (`infra.pq`), `base land`, `base land_use` (`landuse.pq`) y `base water`.
2. `alturas.py` (alturas de edificios), `relieve.py`, `sentinel.py` y `satelite.py` (color del terreno), `lejos.py` y `copas.py` (árboles).
   `alturas.py` y `copas.py` necesitan antes sus índices públicos dentro de `raw/`.
3. `calles.py`, `suelo.py`, `lotes.py`, `objetos.py`, `empaca.py` y `basebin.py`, en ese orden.
4. `python3 ../empaca.py datos ../../datos` convierte el resultado en PNG.

## Fuentes y licencias

- Calles, edificios, comercios y uso de suelo: Overture Maps Foundation, con datos © colaboradores de OpenStreetMap (ODbL), Microsoft y Google Open Buildings.
- Alturas de edificios: Google Open Buildings 2.5D Temporal (CC BY 4.0).
- Árboles: Meta y World Resources Institute, altura de copas (CC BY 4.0).
- Relieve: AWS Terrain Tiles.
- Color del terreno: datos Copernicus Sentinel modificados, 2025.
- `js/earcut.js`: Mapbox, licencia ISC.
- Tipografía Sofia Sans: Google Fonts, licencia OFL.
- Personas: Microsoft Rocketbox, licencia MIT.
- Prepa 2 (`js/prepa2.js`): modelada a mano a partir de las fotos de la página oficial del plantel Nezahualcóyotl
  (<https://plantelnezahualcoyotl.uaemex.mx/conoce-tu-espacio/galeria-fotografica.html>). Las fotos no se incluyen.
  La posición de las esculturas, el mural, el mobiliario y los árboles es aproximada.

Las fachadas, los interiores, las libreas de los camiones y el mobiliario son aproximaciones hechas a partir de fotos y
descripciones; no es material oficial de las empresas ni de las instituciones que aparecen.
