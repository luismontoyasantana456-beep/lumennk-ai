# Publicar Lumennk en Google Play

La app de Android muestra tu sitio a pantalla completa y cobra con Google Play. Por eso **primero hay que encender el sitio** (sección 1 de [PUBLICAR.md](PUBLICAR.md)). Mercado Pago es opcional: solo se usa en el sitio web, nunca dentro de la app.

Costos: 25 USD una vez por la cuenta de Google, unos 8.25 USD al mes de Render, la IA por uso y la comisión de Google por cada venta.

## 1. Tu cuenta de Google Play

1. Regístrate en [Play Console](https://play.google.com/console/signup), paga los 25 USD y verifica tu identidad. Debes tener 18 años o más.
2. Crea el **perfil de pagos** y agrega tu cuenta bancaria. Ahí llega tu dinero. Escribe tus datos bancarios solo en la página de Google.

## 2. Crear la app

1. **Crear app**: nombre `Lumennk AI: tutor y exámenes`, idioma español (Latinoamérica), app, gratuita. Paquete: `com.lumennk.app`. El paquete no se puede cambiar después.
2. Sube el archivo `.aab` en **Pruebas > Prueba interna**. Se genera con la dirección de tu sitio (ver «Generar el archivo»).
3. En **Integridad de la app > Firma de apps de Play** copia la huella **SHA-256** de la clave de firma de la app. Ponla en Render como `LUMENNK_PLAY_HUELLAS`. Sin ella, la app muestra una barra de navegador y no puede cobrar.

## 3. El producto

En **Monetizar > Productos > Productos únicos** crea y activa:

- ID: `lumennk_pro_2_meses` (exacto)
- Nombre: Lumennk Pro, 2 meses
- Precio en México: 200 MXN
- Compra de varias unidades: desactivada

## 4. Permitir que tu servidor confirme las compras

1. En [Google Cloud](https://console.cloud.google.com) crea un proyecto y activa **Google Play Android Developer API**.
2. En **IAM y administración > Cuentas de servicio** crea una, abre **Claves** y descarga una clave **JSON**.
3. En Play Console, **Usuarios y permisos**, invita al correo de esa cuenta de servicio con estos permisos para Lumennk: ver la información de la app, ver datos financieros y administrar pedidos.
4. En Render, sección Environment, agrega `LUMENNK_PLAY_CUENTA` y pega el contenido completo del JSON. Es una clave secreta: no la mandes por chat ni la subas a GitHub.

Google puede tardar horas en activar estos permisos.

## 5. Formularios de Google (Contenido de la app)

| Pregunta | Respuesta |
| --- | --- |
| Acceso a la app | Requiere cuenta. Crea una cuenta de prueba con contraseña, regálale Pro desde **Administrar** y dale esos datos a Google. Con solo 10 minutos no podrían revisarla |
| Anuncios | No tiene |
| Público objetivo | 13 a 15, 16 a 17 y 18 o más. No marques menores de 13: tiene reglas adicionales |
| Contenido generado con IA | Sí. Cada respuesta tiene «Reportar respuesta», y los reportes llegan a **Administrar** |
| Seguridad de los datos: se recopila | Nombre, correo, historial de compras, mensajes al tutor, archivos que sube la persona y actividad en la app |
| Para qué | Funcionamiento de la app, administración de la cuenta y prevención de fraude |
| Se comparte | Los mensajes y documentos se envían a Anthropic para generar la respuesta, como proveedor del servicio. No se venden |
| Cifrado en tránsito | Sí |
| Eliminar la cuenta | `https://TU-DIRECCIÓN/eliminar-cuenta` |

Responde según cómo funcione tu app en ese momento: tú firmas estas declaraciones.

Los textos e imágenes de la ficha están en `tienda/`.

## 6. Probar y publicar

1. En **Configuración > Pruebas de licencias** agrega tu correo de Google. Así compras sin que te cobren.
2. Instala la app desde la prueba interna y compra Pro. Debe activarse solo.
3. Si tu cuenta es personal y nueva, abre una **prueba cerrada** con 12 personas o más durante 14 días seguidos. Consigue unas 15 por si alguna se sale.
4. Después solicita el acceso a producción y envía la app a revisión.

Los reembolsos se hacen en Play Console. Lumennk los revisa cada hora y quita los meses de esa compra.

## Generar el archivo

Se necesita el SDK de Android 36 y Java 17 o posterior. `LUMENNK_FIRMA` es la ruta de tu clave de subida y `LUMENNK_FIRMA_CLAVE` su contraseña. Guarda ambas fuera del proyecto y con copia.

```bash
cd android && ./gradlew bundleRelease -PlumennkHost=TU-DIRECCIÓN -PlumennkVersion=1
```

El resultado queda en `android/app/build/outputs/bundle/release/app-release.aab`. Sube `lumennkVersion` en cada actualización. Los cambios del sitio no necesitan otra versión de la app.
