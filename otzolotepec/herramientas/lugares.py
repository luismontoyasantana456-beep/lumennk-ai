"""Nombres de negocios reales (Overture Maps) y casas copiadas a mano de Street View.

Letreros: (texto, x, y, clase).  Solo negocios y lugares publicos; sin telefonos, logotipos ni nombres de particulares.
Casas reales: ((x, y), estilo).  Claves del estilo:
  n pisos, t tipo, c color, z color del zoclo, r techo, f fachada por piso (V ventana, W ventana ancha, v chica, A arco,
  T tres arcos, P puerta, Z zaguan, C cortina metalica, B balcon, L aparador, - muro), m color de puertas y cortinas,
  w acabado (0 liso, 1 rugoso, 2 block, 3 tabique), x extra.
"""
LETREROS = [
    # San Mateo Mozoquilpan
    ('OBSEQUIANDO', 219, 392, 'regalos'), ('MATERIALES REVOLUCIÓN', 234, 449, 'materiales'), ('CONSULTORIO MÉDICO VIDA', 209, 574, 'salud'), ('SANATORIO SAN MATEO', 201, 599, 'salud'),
    ('BD CAFETERÍA', 190, 765, 'comida'), ('SMART STORE', 210, 875, 'tienda'), ('NICODENT', 201, 892, 'salud'), ('MARI FASHION', 213, 909, 'ropa'), ('TAQUERÍA LOS GIRASOLES', 211, 931, 'comida'),
    ('PIZZAS ATENAS', 206, 1004, 'comida'), ('SALÓN LA JOIA', 210, 1046, 'fiesta'), ('PAPELERÍA LILIA', 207, 1048, 'papeleria'), ('CERVECERÍA SAN MATEO', 223, 1051, 'bebidas'), ("VE'E XUXU POSTRERÍA", 229, 1061, 'comida'),
    ('JARDÍN FLAMINGOS', 288, 1196, 'fiesta'), ('ESTANCIA INFANTIL MIS ANGELITOS', 128, 1195, 'escuela'), ('VINOS Y LICORES ABELARDES', 134, 1267, 'bebidas'), ('ARTÍCULOS DEPORTIVOS SUÁREZ', 221, 1345, 'ropa'),
    ('ALQUILADORA SUÁREZ', 230, 1386, 'fiesta'), ('MARISQUERÍA TÍO PERRO', 252, 1435, 'comida'), ('SECUNDARIA 416 ADOLFO LÓPEZ MATEOS', 212, 1606, 'escuela'),
    # Villa Cuauhtemoc
    ('GASOLINERA', -231, -967, 'materiales'), ('TACOS DE GUISADO LUPITA', -258, -946, 'comida'), ('BANCO AZTECA', -39, -929, 'tienda'), ('BURGUER FACTORY', -272, -929, 'comida'), ('HAZDAR CAFÉ', -268, -919, 'comida'),
    ('REGISTRO CIVIL 01', -251, -909, 'gobierno'), ('PURO SNACK', -178, -903, 'comida'), ('MUNDO ROSA', -270, -889, 'regalos'), ('GENOMA CREATIVO', -259, -873, 'papeleria'), ('BASICS JEANS & CO.', -42, -862, 'ropa'),
    ('HOTEL BAMER', -42, -841, 'hotel'), ('HOMERO FASHIONIST', -51, -833, 'ropa'), ('SUPERCITO', -286, -823, 'tienda'), ('FOTO CENTRO', -264, -821, 'papeleria'), ('PASTELERÍA EL SABOR DE LA ELEGANCIA', -41, -819, 'comida'),
    ('LA CURA CEVICHERÍA', -34, -817, 'comida'), ('VILLA FESTEJANDO', -61, -817, 'comida'), ("DIVA'S ESTÉTICA", -278, -813, 'belleza'), ('CONSULTORIO DENTAL BE SMILEY', -265, -802, 'salud'), ('MODA INFANTIL VISALE', -45, -787, 'ropa'),
    ('ÓPTICA MARTELL', -61, -779, 'salud'), ('PAPELERÍA EL PORTALITO', -255, -766, 'papeleria'), ('MARISCOS SAN LUIS', -260, -763, 'comida'), ('EL·ATRIO', -83, -756, 'comida'), ('HOTEL DEL CENTRO', 13, -749, 'hotel'),
    ('CARNITAS DON BLAS', -64, -746, 'comida'), ('DEFELXS', -264, -745, 'ropa'), ('ESCUELA FRAY PEDRO DE GANTE', -55, -707, 'escuela'), ('PIZZA MAJARES', -271, -703, 'comida'), ('ANTOJITOS ZUPITA', -407, -694, 'comida'),
    ('MUEBLERÍA CABRERA', -78, -690, 'tienda'), ('PORTO CERVE', -315, -686, 'bebidas'), ('TORTILLERÍA DON LUPE', -299, -681, 'comida'), ('FARMACIA SAN JUAN', -192, -679, 'farmacia'), ('CONSULTORIO DENTAL MIVALDENT', -61, -678, 'salud'),
    ('FARMACIAS GI', -169, -675, 'farmacia'), ('AGUA INMACULADA', -150, -673, 'tienda'), ('FLAMINGO COSMÉTICOS', -122, -666, 'belleza'), ('CENTRO DE SALUD', 12, -657, 'salud'), ('FARMACIA RAPHÁ', -58, -653, 'farmacia'),
    ('POZOLERÍA GUERRERO', -51, -653, 'comida'), ('VILLA PIZZA', -62, -651, 'comida'), ('FORRAJES Y MASCOTAS', -236, -645, 'materiales'), ('DULCERÍA PAYASITO', -233, -617, 'comida'), ('INSTITUTO LONDRES', -88, -611, 'escuela'),
    ('VILLA CAFÉ', -79, -600, 'comida'), ('PANADERÍA LA PAZ', -84, -565, 'comida'), ('PRIMARIA MANUEL JOSÉ OTHÓN', -222, -564, 'escuela'), ('TAQUERÍA LA RIOJA', -46, -563, 'comida'), ('B&B SHOP', -343, -542, 'ropa'),
    ('ARTE FLORAL ZAIRETH', -252, -536, 'regalos'), ('TIENDAS 3B', -84, -529, 'tienda'), ('FARMAPRONTO', -75, -507, 'farmacia'), ('FUNERALES PEÑA', -127, -510, 'tienda'), ('SECUNDARIA JESÚS GONZÁLEZ ORTEGA', -479, 91, 'escuela'),
    ('PRIMARIA MIGUEL HIDALGO', 88, 308, 'escuela'), ('HOSPITAL MUNICIPAL', 29, -151, 'salud'),
]

CASAS_REALES = [
    # --- Calle Adolfo Lopez Mateos, punto A (19.4327, -99.5557) ---
    ((117, 953), dict(n=1, t=0, c='#e8417f', z='#c22e68', f=['V P V'], m='#2b62b5', r='lamina', w=0)),
    ((113, 964), dict(n=1, t=4, c='#9b9a95', w=2, f=['V -'])),
    ((133.5, 955), dict(n=1, t=0, c='#b99a72', w=3, x='muro', f=['-'])),
    # --- punto B (19.4343, -99.5558) ---
    ((119, 1087), dict(n=3, t=0, c='#b5332c', z='#d9c7a4', f=['P V', 'V V', 'V V'], m='#f2f0ea', w=1, x='piedra')),
    ((128, 1085), dict(n=2, t=4, c='#9c9b96', w=2, f=['P V', 'V V'], m='#3f7d55', x='tinacos')),
    ((122.5, 1107), dict(n=2, t=5, c='#f2b48d', z='#d98d62', f=['C C', 'A A'], m='#1f8a4c', w=0, x='escalones')),
    ((124, 1139), dict(n=1, t=4, c='#a3a19b', w=2, f=['V P'], m='#f4f4f0')),
    ((97, 1133), dict(n=1, t=0, c='#c9c8c2', z='#aaa9a2', f=['A P A'], m='#2d2a28', w=0)),
    ((97, 1145), dict(n=1, t=4, c='#9d9c97', w=2, f=['- V'])),
    ((124, 1166), dict(n=1, t=0, c='#b9dba6', z='#7fb071', f=['V P V'], w=0)),
    # --- cruce con la calle lateral, punto C (19.4357, -99.5557) ---
    ((135.5, 1271), dict(n=2, t=1, c='#f4f3ee', z='#b02a2a', f=['C C', 'V -'], m='#d8d8d4', w=0, x='obra', l='VINOS Y LICORES ABELARDES', k='bebidas')),
    ((124, 1275), dict(n=2, t=0, c='#d9703c', z='#8c8a84', f=['Z P', 'B V'], m='#5b3a24', w=0, x='cisnes')),
    ((127, 1256), dict(n=2, t=0, c='#e9c23c', z='#b98f22', f=['P V', 'T'], m='#4a3626', w=1, x='trabe')),
    ((131, 1215), dict(n=3, t=0, c='#e7dfcf', z='#8a5a3a', f=['Z P', 'B V', 'V V'])),
    ((132, 1224), dict(n=2, t=1, c='#8fc1d4', z='#3f7f99', f=['C P', 'V V'])),
    # --- frente a la secundaria, punto E (19.4384, -99.5550) ---
    ((146, 1554), dict(n=2, t=2, c='#f0ead8', z='#2f6fb3', f=['W W W W W W W P', 'W W W W W W W W'], m='#2f6fb3', w=0)),
    ((183, 1520), dict(n=1, t=2, c='#f2eedf', z='#2f6fb3', f=['W W P'], m='#2f6fb3')),
    ((148, 1504), dict(n=2, t=2, c='#efe9d6', z='#2f6fb3', f=['W W W P', 'W W W W'], m='#2f6fb3')),
    ((212, 1606), dict(n=2, t=2, c='#f0ead8', z='#2f6fb3', f=['W W W W P', 'W W W W W'], m='#2f6fb3')),
    ((213, 1541), dict(n=3, t=4, c='#9a9994', w=2, f=['Z P', 'V V', '- -'])),
    ((209, 1550), dict(n=1, t=4, c='#a5a39c', w=2, f=['V P'])),
    # --- alrededor del atrio de San Mateo ---
    ((182, 769), dict(n=2, t=1, c='#f0c53a', z='#c9962a', f=['L L P L', 'B B B B'], m='#f7f4ea', w=0, x='arcos', l='PALETERÍA', k='comida')),
    ((170, 735), dict(n=1, t=1, c='#c9a77c', z='#8f6a48', f=['C C P'], m='#8c8f93', r='teja')),
    ((172, 701), dict(n=1, t=5, c='#edc24e', z='#8f4a2c', f=['P V V P'], m='#4a2f1e', x='portal')),
    ((247, 684), dict(n=2, t=0, c='#f6f6f2', z='#2f62b0', f=['P A A', 'A A A'], m='#2f62b0', w=0)),
]
