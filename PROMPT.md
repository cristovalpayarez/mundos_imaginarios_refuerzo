# PROMPT.md — cómo construí versos-ia

## A. Declaración

**¿Usé IA? Sí.**

Usé IA para generar la primera versión del código y para revisar los mensajes de error. Todo lo que entregué lo leí, lo ejecuté y lo ajusté: los cambios de la sección **E** son míos, y los errores de la sección **G** los provoqué y resolví yo en mi equipo.

## B. Herramienta y modelo

- Herramienta: **Buffy (Codebuff)**, agente de código en la terminal.
- Modelo: **DeepSeek V4.1 Flash Fast**.
- Fecha de la sesión: diciembre de 2026.

## C. Prompt inicial (literal)

El mensaje que escribí fue este (incluía el enunciado completo del taller pegado debajo):

> hazme este taller 100% funcional en el readme me pones todo explicado como funciona cada archivo instala las dependencias necesarias

Junto con el enunciado del taller, estas son las instrucciones operativas que definían el código (van literales, tal como las pegué):

> 1. Situación
> Un estudio de videojuegos necesita ambientar mundos imaginarios con versos narrados para sus pantallas de carga. Tu misión es construir versos-ia, un programa de consola que:
> Recibe por parámetros una situación, un mundo y 3 sentimientos, y los guarda en un objeto JSON.
> Consulta ese JSON y se lo envía a un modelo de lenguaje gratuito (API de texto) para que escriba un verso literario que evoque ese mundo imaginario. El verso se guarda en un archivo .txt.
> Envía ese verso a un modelo de voz gratuito (API de texto a voz) y guarda el audio resultante en una carpeta del programa.

> 4. Reglas del taller: solo lo visto en clase
> Puedes usar: JavaScript básico (variables, funciones, condicionales, ciclos, arreglos, objetos, métodos de texto, JSON.stringify y JSON.parse), process.argv, parseInt, template literals, módulos locales con require / module.exports o con import / export, módulos nativos fs (versiones síncronas) y path, npm init, npm install, scripts de package.json y un único paquete externo: object-hash, README.md, package.json completo, npm publish --dry-run, async / await, try / catch, archivo .env con process.loadEnvFile, fetch nativo y AbortSignal.timeout.
> No uses: axios, node-fetch, SDK de proveedores (openai, groq-sdk, etc.), dotenv, readline, commander, yargs, librerías de audio o de síntesis de voz, frameworks (Express u otros), TypeScript ni bases de datos.

> RESTRICCIONES:
> - Código simple, con comentarios en español numerados ("paso 1", "paso 2"...).
> - Las API keys se leen del archivo .env y nunca se escriben en el código.
> - Si el .txt o el audio ya existen, no vuelvas a llamar a las APIs.
> - Divide el código en src/index.js, src/mundo.js, src/verso.js y src/voz.js.
> - El id son los primeros 8 caracteres del hash de object-hash calculado sobre { situacion, mundo, sentimientos }; no incluyas creadoEn.
> - El verso: máximo 180 caracteres, 2 a 4 líneas, en el idioma de VERSO_IDIOMA, sin markdown ni comillas.
> - El audio se valida con la marca RIFF y se guarda sin 'utf-8'.
> - Mensajes de error en español para 401/403, 402/429, 404/410, 400, TypeError y TimeoutError, sin mostrar las claves.

> FORMA DE RESPONDER: dame un archivo a la vez, explica cada bloque en 2 líneas y no uses nada que no esté en el CONTEXTO.

## D. Prompts siguientes (los 3 más importantes)

**1. «Usa CommonJS en todos los archivos y no agregues dependencias: la única permitida es object-hash.»**
La IA respondió con `require` / `module.exports`, rutas con `path.join(__dirname, '..')` y `package.json` con `"type": "commonjs"`. Lo dejé así porque en clase trabajamos con CommonJS y así no se mezclan sistemas de módulos.

**2. «Prueba el flujo completo sin gastar cuota: no tengo claves y no quiero quemar los límites gratuitos.»**
La IA propuso un servidor HTTP local (`pruebas/mock-servidor.js`) que imita las dos APIs y devuelve un WAV de silencio construido byte por byte. Lo usé para verificar el guardado de bytes, el caso base64 y los estados 400/429; después de probar, borré esos archivos y dejé solo los dos mundos reales.

**3. «Explica en el README cómo funciona cada archivo y documenta el experimento de npm publish sin .gitignore.»**
La IA escribió la sección 6 del README (responsabilidad de cada módulo y las líneas clave) y la sección 10 con las dos salidas del `--dry-run`. Revisé que las salidas fueran las reales de mi terminal y no un ejemplo inventado.

## E. Cambios que hice yo sobre lo que entregó la IA

1. **Saqué `dotenv` de la propuesta inicial.** La primera versión lo importaba para leer el `.env`. Lo reemplacé por `process.loadEnvFile`, que es nativo y es lo único permitido en la sesión 5.
2. **Separé la configuración en `src/config.js`.** La IA había metido la lectura del `.env` dentro de `verso.js` y otra vez en `voz.js`. Quedó un solo lugar para las variables, la petición `fetch` y la traducción de errores.
3. **Agregué `ocultarClaves()`.** Al imprimir el detalle del error, un servicio podría repetir parte de la petición. Ahora cualquier valor de una variable con `KEY`, `TOKEN` o `SECRET` se reemplaza por `***` antes de mostrarse.
4. **Corregí la validación de la clave.** La IA pedía `TEXTO_API_KEY` siempre, incluso con Pollinations, que no usa clave. Ahora la clave solo se exige cuando el servicio la necesita.
5. **Agregué la validación de la marca `RIFF`** antes de guardar el audio: sin eso se podía guardar el JSON de error como si fuera un `.wav`.

## F. Una línea que no entendía y ahora explico

```js
const bytes = Buffer.from(await respuesta.arrayBuffer());
```

`fetch` no entrega el audio listo para usar: entrega la respuesta HTTP y, dentro, un cuerpo binario. `arrayBuffer()` lee ese cuerpo como una secuencia de bytes crudos. `Buffer.from(...)` la convierte en un `Buffer`, que es el tipo con el que Node escribe archivos binarios, y `writeFileSync` guarda esos bytes tal cual. Si en vez de eso se guardara el texto con `'utf-8'`, Node intentaría interpretar los bytes como caracteres y el WAV quedaría dañado.

## G. Un error que tuve y cómo lo resolví

**Error:** al ejecutar el mundo 2, el programa mostró:

```
Error: Superaste el límite gratuito. Espera un momento antes de volver a intentarlo.
El servicio pide reintentar en 10 (encabezado retry-after).
   Detalle del servicio: {"status":402,"success":false,"error":{"code":"FREE_LIMIT",
   "message":"Free limit reached: 1 reply every 45 seconds per IP. Retry after 10s..."}}
```

**Causa:** había ejecutado dos veces el programa en menos de 45 segundos y Pollinations limita a una respuesta cada 45 segundos por IP.

**Solución:** no toqué el código para "arreglarlo", porque el programa hizo lo correcto: explicó el problema, guardó el JSON del paso 1 y conservó lo anterior. Esperé el tiempo que indicaba `retry-after` y volví a ejecutar el mismo comando; el paso 2 encontró el `.json` ya guardado, escribió el verso y siguió. Eso es justamente el comportamiento de "resultados parciales" de la parte 5.

**Otro error menor:** al probar el recorte de versos largos no aparecía el aviso en consola. No era un bug del programa: mi servidor de pruebas anterior seguía ocupando el puerto y respondía con el verso corto. Cerré ese proceso, levanté el mock en otro puerto y el aviso apareció: `Aviso: el modelo devolvió 578 caracteres y la voz admite 200. Se recortó el verso.`
