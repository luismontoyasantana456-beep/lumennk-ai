# Publicar Lumennk en internet

Al terminar tendrás una dirección propia donde cualquiera entra con su correo, estudia 10 minutos gratis y paga Pro. El pago se confirma y se activa solo.

## Qué necesitas

| Cuenta | Para qué | Costo |
| --- | --- | --- |
| [GitHub](https://github.com) | Guardar el código | Gratis |
| [Render](https://render.com) | Mantener el sitio encendido | Unos 8.25 USD al mes (servidor de 7 USD y 5 GB de disco) |
| [Claude Platform](https://platform.claude.com) | Las respuestas de la IA | Por uso; se carga saldo |
| [Mercado Pago](https://www.mercadopago.com.mx/developers) | Cobrar | Comisión por venta |

Nunca compartas tus claves ni las pegues en un chat. Van solo en Render, en la sección Environment.

## 1. Encender el sitio

1. En Claude Platform crea una clave de API, carga saldo y pon un **límite de gasto mensual**.
2. En Render elige **New > Blueprint** y conecta el repositorio de Lumennk.
3. Llena los datos que pide:
   - `ANTHROPIC_API_KEY`: tu clave de IA.
   - `LUMENNK_ADMIN_CORREO` y `LUMENNK_ADMIN_CLAVE`: con esto entras a administrar. La clave debe tener 12 caracteres o más y ser distinta de tus otras contraseñas.
   - `LUMENNK_RESPONSABLE`: tu nombre o el de tu negocio. Sale en el aviso de privacidad.
   - `LUMENNK_CONTACTO`: un correo de atención que puedas mostrar al público.
4. Abre la dirección que te da Render, elige **Ya tengo cuenta** y entra con tu correo y clave de administración. Haz una pregunta al tutor para comprobar que la IA responde.

## 2. Conectar el cobro

1. En Mercado Pago, entra a **Tus integraciones** y crea una aplicación para pagos en línea con **Checkout Pro**.
2. En **Webhooks > Configurar notificación** pon `https://TU-DIRECCIÓN/api/avisos/mercadopago`, marca el evento **Pagos** y guarda. Copia la clave secreta que aparece.
3. En Render, sección **Environment**, agrega:
   - `MP_ACCESS_TOKEN`: el Access Token de la aplicación.
   - `MP_WEBHOOK_SECRET`: la clave secreta del paso anterior.
4. Haz primero una compra con las credenciales y cuentas **de prueba** de Mercado Pago. Después cambia a las de producción (token y clave secreta) y haz una compra real; puedes reembolsártela desde Mercado Pago, y Pro se quita solo.

## 3. Antes de anunciarlo

- Lee `/privacidad` y `/terminos` en tu sitio y pide a una persona abogada que los revise. Son un punto de partida.
- Si lo usarán menores de edad, revisa las [reglas de Anthropic para servicios con menores](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors). Lumennk ya avisa que es una IA, pide permiso de un adulto y da instrucciones de seguridad a la IA, pero no comprueba la edad.
- Consulta con tu contador cómo facturar las ventas.

## Administrar

Entra con tu cuenta y toca **Administrar**. Ahí ves cuentas, ingresos y gasto estimado de IA; puedes dar o quitar Pro y crear un enlace para quien olvidó su contraseña. Los reembolsos se hacen en Mercado Pago.

## Ajustes opcionales (Environment en Render)

| Variable | Qué hace | Si no la pones |
| --- | --- | --- |
| `LUMENNK_MODEL` | Modelo de IA. En Render viene puesto el económico, `claude-haiku-5-5`. `claude-sonnet-5-6` cuesta unas 20 veces más y `claude-opus-5-6` unas 40, y razonan mejor | `claude-opus-5-6` |
| `LUMENNK_PRECIO` | Precio de Pro en pesos | 200 |
| `LUMENNK_PRUEBAS_USD_DIA` | Gasto diario máximo de IA en pruebas gratis. Al llegar, las pruebas se pausan hasta el día siguiente; Pro sigue igual | 5 |
| `LUMENNK_PRUEBAS_POR_RED` | Pruebas gratis por red cada 24 horas. Súbelo si una escuela comparte internet | 15 |
| `LUMENNK_URL` | Tu dominio propio, por ejemplo `https://lumennk.mx`. Al ponerlo, actualiza también la dirección en Mercado Pago | La dirección de Render |

El disco guarda cuentas y documentos, y Render le hace una copia diaria. No borres el disco: ahí está todo.

## Probarlo en tu computadora

```
LUMENNK_URL=http://localhost:4400 LUMENNK_ADMIN_CORREO=tu@correo.com LUMENNK_ADMIN_CLAVE=una-clave-de-12 ANTHROPIC_API_KEY=... npm run publico
```
