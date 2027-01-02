"""Ultimo paso de la tuberia: mete cada .bin en un PNG de grises sin perdida.

El sitio donde vive el juego solo entrega imagenes y texto a quien abre un enlace publico,
asi que los datos viajan como imagen. Los primeros 4 bytes son el largo real (little endian);
js/datos.js los recupera leyendo los trozos IDAT, sin pasar por el decodificador de imagenes.

Uso: python3 empaca.py carpeta_con_bin carpeta_destino
"""
import struct, sys, zlib
from pathlib import Path

ANCHO = 1024


def trozo(tipo: bytes, datos: bytes) -> bytes:
    return struct.pack('>I', len(datos)) + tipo + datos + struct.pack('>I', zlib.crc32(tipo + datos))


def a_png(crudo: bytes) -> bytes:
    lleno = struct.pack('<I', len(crudo)) + crudo
    alto = -(-len(lleno) // ANCHO)
    lleno = lleno.ljust(alto * ANCHO, b'\0')
    filas = b''.join(b'\0' + lleno[i * ANCHO:(i + 1) * ANCHO] for i in range(alto))
    cab = struct.pack('>IIBBBBB', ANCHO, alto, 8, 0, 0, 0, 0)
    return b'\x89PNG\r\n\x1a\n' + trozo(b'IHDR', cab) + trozo(b'IDAT', zlib.compress(filas, 9)) + trozo(b'IEND', b'')


if __name__ == '__main__':
    origen, destino = Path(sys.argv[1]), Path(sys.argv[2])
    a = b = 0
    for f in sorted(origen.glob('*.bin')):
        crudo = f.read_bytes()
        png = a_png(crudo)
        (destino / (f.stem + '.png')).write_bytes(png)
        a += len(crudo)
        b += len(png)
    print(f'{a / 1e6:.2f} MB -> {b / 1e6:.2f} MB')
