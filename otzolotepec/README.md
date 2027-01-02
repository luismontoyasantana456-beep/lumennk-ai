# Otzolotepec en 3D

Un mundo para caminar, como videojuego, con dos lugares de Otzolotepec, Estado de México:

- **San Mateo Mozoquilpan**: su iglesia (por fuera y por dentro, con campanario), el atrio, las calles y la **calle Adolfo López Mateos** completa, del centro a la secundaria.
- **Villa Cuauhtémoc**: la parroquia de San Bartolomé, la plaza Hidalgo con su quiosco, el palacio municipal, los portales, las letras y el arco de la entrada.

Un metro en el juego es un metro en la realidad. Son unos 3 por 4 kilómetros, 11,500 construcciones y 120 kilómetros de calles que se pueden recorrer.

## Cómo abrirlo

Es una página web sin compilación ni dependencias que instalar. Solo necesita un servidor de archivos:

```sh
cd otzolotepec/juego
python3 -m http.server 8000     # y abrir http://localhost:8000
```

Funciona en computadora y en celular, con un navegador que tenga WebGL 2.

## Controles

| Tecla | Acción | En el celular |
| --- | --- | --- |
| W A S D o flechas | Caminar | Pulgar izquierdo |
| Ratón | Mirar | Pulgar derecho |
| Shift | Correr | Arrastrar hasta el borde |
| Espacio | Saltar; con el dron, subir | Botón Saltar |
| E, Q | Saludar, sentarse, subir a la torre o a los juegos | Botón que aparece |
| B | Bici | Botón Bici |
| V | Cambiar de vista | Botón Vista |
| F | Dron (C baja) | Menú |
| M | Mapa y viaje rápido | Mapa redondo |
| T | Cambiar la hora | Menú |
| Esc | Menú | Botón Menú |

En el menú también están la fiesta patronal, la pintura de la iglesia en 2022, 2024 y 2025, y la calidad de imagen.

## Carpetas

- `juego/`: la página. `index.html`, el código en `js/`, el mapa ya procesado en `datos/`, las imágenes en `img/` y three.js en `lib/`. `prueba.html` abre el mundo en una vista fija para revisar modelos.
- `herramientas/`: los programas de Python que convirtieron los datos abiertos en los archivos de `datos/` e `img/` (pasos 1 a 6, texturas, hojas y nubes). Los datos originales no se guardan aquí porque pesan mucho.

## Qué es real y qué es interpretación

Las calles, la posición y el tamaño de las casas, el relieve, las milpas y los árboles vienen de datos abiertos. Las dos iglesias, el palacio, la plaza, el arco y la calle Adolfo López Mateos se modelaron a mano mirando fotos, videos y vistas de calle públicas; ninguna foto ajena está incluida.

Lo que no se ve en ninguna foto es una interpretación: el color de muchas casas, los patios, buena parte de los interiores y varios letreros.

## Créditos de los datos

- © colaboradores de OpenStreetMap (ODbL)
- Overture Maps Foundation y Microsoft Building Footprints
- Google Open Buildings (CC BY 4.0)
- Relieve: Copernicus DEM © DLR y Airbus, provisto por la ESA
- Imagen de fondo: contiene datos modificados de Copernicus Sentinel-2
- Altura de los árboles: Meta y World Resources Institute (CC BY 4.0)
- three.js 0.188.0 (licencia MIT, en `juego/lib/LICENSE-three.txt`)
