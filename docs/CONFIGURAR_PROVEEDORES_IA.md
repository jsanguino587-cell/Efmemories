# Configurar proveedores de IA

Puedes guardar claves desde Ajustes en el teléfono: se cifran dentro del SQLite local del perfil con la clave derivada de tu contraseña. Al utilizar IA, el navegador las descifra y las envía por una petición a la ruta de EF, que las reenvía al proveedor; no se guardan en la base de datos del servidor ni aparecen en registros de aplicación. En una instalación publicada, usa HTTPS y no compartas tu dispositivo ni una sesión abierta.

## Proveedores de texto

La aplicación ya incluye adaptadores para:

 - Gemini: `GEMINI_API_KEY`
- DeepSeek: `DEEPSEEK_API_KEY`

No hace falta instalar un SDK adicional para cada proveedor: las rutas usan sus APIs compatibles con Chat Completions. Las credenciales y la cuenta de facturación se crean directamente en el sitio oficial del proveedor.
2. Selecciona OpenAI, OpenRouter, Groq, DeepSeek o Gemini.
## Configuración desde el teléfono
Para Gemini, crea la clave en [Google AI Studio](https://aistudio.google.com/apikey), elige **Gemini** en el selector, pega la clave y pulsa **Guardar clave**. El modelo inicial es `gemini-2.5-flash`; puedes cambiarlo por un identificador habilitado en tu proyecto de Google AI Studio.

1. Inicia sesión en EF - Memories y abre **Ajustes → Inteligencia artificial**.
2. Selecciona OpenAI, OpenRouter, Groq o DeepSeek.
3. Pega la clave en **Clave de [proveedor]** y pulsa **Guardar clave**. No aparecerá de nuevo después de guardarla; el panel mostrará que quedó guardada.
GEMINI_API_KEY=
4. Escribe el identificador de modelo de tu cuenta y pulsa **Comprobar conexión** para hacer una petición breve.
5. Para portadas, pega una clave OpenAI en **Clave de OpenAI para imágenes** y pulsa **Guardar clave de imágenes**. También puedes dejar ese campo sin clave si guardaste una clave OpenAI para texto; la aplicación la reutiliza.
6. Para quitar una credencial, pulsa **Eliminar clave** junto al campo correspondiente.
En el proyecto de Vercel, abre **Settings → Environment Variables** y crea las variables necesarias para Preview y Production, incluida `GEMINI_API_KEY` si corresponde. Nunca pongas claves IA como variables `NEXT_PUBLIC_*`. Después de guardar cambios, vuelve a desplegar para que el servidor las lea. El botón **Comprobar conexión** valida el proveedor seleccionado.

Las credenciales se guardan solo en ese perfil y dispositivo. Si olvidas la contraseña del perfil, no se puede descifrar su base local; conserva un respaldo seguro antes de cambiar de teléfono.

## Configuración alternativa de servidor

Para desarrollo o para administrar una clave compartida, también puedes configurar `.env.local` en la raíz del proyecto. Copia `.env.example`, coloca la clave en la variable correspondiente y reinicia Next.js. No uses el prefijo `NEXT_PUBLIC_`.

Ejemplo sin credenciales reales:

```dotenv
OPENROUTER_API_KEY=sk-or-pega-tu-clave-aqui
GROQ_API_KEY=
OPENAI_API_KEY=
DEEPSEEK_API_KEY=
OPENAI_IMAGE_API_KEY=
OPENAI_IMAGE_MODEL=gpt-image-1
```

No guardes claves reales en `.env.example`, en el código, en capturas o en mensajes. Si una clave se expone, revócala y genera otra desde el panel del proveedor.

## Generación de imágenes

La generación de portadas usa la API de imágenes de OpenAI desde `/api/images`. Puedes guardar la clave en Ajustes o usar `OPENAI_IMAGE_API_KEY` en `.env.local`. La clave local se envía en la solicitud y no se conserva en el servidor; la variable de entorno permite que el servidor la administre. Si ya hay `OPENAI_API_KEY`, la ruta puede reutilizarla; se puede cambiar el modelo con `OPENAI_IMAGE_MODEL`.

Abre una historia y pulsa **Generar portada con IA**. La imagen generada se guarda junto a esa historia en el almacenamiento local cifrado. La generación de imágenes puede tener un costo independiente al chat; revisa precios y límites en tu cuenta de OpenAI.

## Vercel

En el proyecto de Vercel, abre **Settings → Environment Variables** y crea las variables necesarias para Preview y Production. Nunca pongas claves IA como variables `NEXT_PUBLIC_*`. Después de guardar cambios, vuelve a desplegar para que el servidor las lea. El botón **Comprobar conexión** informa qué servicios detecta.

## Costos y disponibilidad

No hay una API gratuita que garantice cuota y disponibilidad permanentes. Las cuotas gratuitas pueden cambiar. Configura solo el proveedor que vayas a usar, establece límites de gasto en su panel y monitoriza el consumo. Si la clave no está configurada, la app informa del estado en Ajustes; no genera una respuesta simulada como si fuera real.

## Datos aislados por historia

Cada historia guarda sus propias categorías, reglas, capítulos, personajes, conversaciones y publicaciones de Vortex bajo su identificador. Al conversar, la ruta IA solo recibe el contexto de la historia y ficha del personaje activos. Las historias se guardan en la SQLite cifrada del perfil local; no se sincronizan entre dispositivos hasta conectar Supabase.
