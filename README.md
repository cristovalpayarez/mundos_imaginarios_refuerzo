# versos-ia

Programa de consola en Node.js que **ambienta mundos imaginarios con versos narrados** para las pantallas de carga de un videojuego.

Recibe una situación, un mundo y tres sentimientos; guarda esa información en un JSON, le pide a un modelo de lenguaje un verso literario y convierte ese verso en audio con un modelo de texto a voz.

```
[Terminal: situación, mundo y 3 sentimientos]
              │  process.argv
              ▼
   data/mundo_<id>.json           (objeto JSON)
              │  se lee el JSON guardado
              ▼
   API de TEXTO (fetch)  ───►  versos/mundo_<id>.txt
              │  se envía el verso
              ▼
   API de VOZ (fetch)    ───►  audios/mundo_<id>.wav
```

---

## 1. Requisitos

| Requisito | Detalle |
| --- | --- |
| Node.js | **20.12 o superior** (`node -v`). Hace falta por `process.loadEnvFile` y `AbortSignal.timeout`. |
| npm | Incluido con Node. |
| Git | Para el control de versiones y para el experimento de `npm publish`. |
| Reproductor de audio | Cualquiera que abra `.wav`. |
| Cuenta gratuita | Solo para la **voz** (Groq o Cloudflare). El texto funciona sin clave con Pollinations. |

---

## 2. Instalación

```bash
git clone <url-del-repositorio>
cd versos-ia
npm install          # instala el único paquete externo: object-hash
cp .env.example .env # en Windows: copy .env.example .env
```

Después abre `.env` y pega tu clave de voz (ver sección 3).

`npm install` descarga `object-hash@3`, el **único** paquete externo del proyecto. Todo lo demás es Node puro: `fs`, `path`, `process`, `fetch` y `Buffer`.

---

## 3. Configuración de los servicios

Todo se configura en el archivo `.env` de la raíz. `.env` **no se sube a Git**; `.env.example` sí, y es la plantilla.

### 3.1 Modelo de TEXTO

| Servicio | Modelo | Clave | Límite gratuito | Enlace |
| --- | --- | --- | --- | --- |
| **Pollinations** | `openai` | no necesita | 1 respuesta cada ~45 s por IP | <https://text.pollinations.ai> |
| **Groq** | `openai/gpt-oss-20b` | `gsk_...` | 30 peticiones/min y 1.000/día | <https://console.groq.com/keys> |
| **NVIDIA** | `openai/gpt-oss-20b` | `nvapi-...` | créditos de prueba | <https://integrate.api.nvidia.com> |

Los tres hablan el mismo formato (compatible con OpenAI). La petición es:

```json
{ "model": "...", "messages": [ { "role": "system", "content": "..." }, { "role": "user", "content": "..." } ] }
```

y el verso se lee de `datos.choices[0].message.content`.

> **Nota medida en este proyecto:** Pollinations devuelve `402 FREE_LIMIT` si se pide dos veces en menos de 45 segundos. El programa lo explica y conserva lo ya generado.

### 3.2 Modelo de VOZ

| Opción | Idioma | Clave | Límite | Enlace |
| --- | --- | --- | --- | --- |
| **Groq · Orpheus V1 English** | inglés | la misma de Groq | máx. **200 caracteres** por petición, cuota de voz pequeña | <https://console.groq.com/docs/text-to-speech> |
| **Cloudflare · Deepgram Aura-2 ES** | español | token + Account ID | 10.000 neuronas/día | <https://developers.cloudflare.com/workers-ai/models/aura-2-es/> |

Voces de Orpheus: `autumn`, `diana`, `hannah`, `austin`, `daniel`, `troy`.
Voces de Aura-2 (`speaker`): `sirio`, `nestor`, `carina`, `celeste`, `alvaro`, `diana`, `aquila`, `selena`, `estrella`, `javier`.

### 3.3 Presets listos para copiar

**A) Texto sin clave + voz Groq en inglés** (lo que trae `.env.example`):

```env
TEXTO_URL=https://text.pollinations.ai/openai
TEXTO_MODELO=openai
TEXTO_API_KEY=

VOZ_URL=https://api.groq.com/openai/v1/audio/speech
VOZ_MODELO=canopylabs/orpheus-v1-english
VOZ_NOMBRE=hannah
VOZ_API_KEY=gsk_tu_clave_de_groq

VERSO_IDIOMA=English
```

**B) Groq para texto y voz:**

```env
TEXTO_URL=https://api.groq.com/openai/v1/chat/completions
TEXTO_MODELO=openai/gpt-oss-20b
TEXTO_API_KEY=gsk_tu_clave
# ...la misma clave en VOZ_API_KEY
```

**C) Voz en español con Cloudflare (el modelo va dentro de la URL):**

```env
VOZ_URL=https://api.cloudflare.com/client/v4/accounts/TU_ACCOUNT_ID/ai/run/@cf/deepgram/aura-2-es
VOZ_MODELO=@cf/deepgram/aura-2-es
VOZ_NOMBRE=aquila
VOZ_API_KEY=tu_token_de_cloudflare
VERSO_IDIOMA=español
```

> El **idioma del verso debe coincidir con el de la voz**: la voz no traduce, solo lee. Si el texto está en español y la voz es Orpheus (inglés), el audio sonará ininteligible.

Las claves se escriben **sin comillas y sin espacios**. Si el servicio responde 401, revisa eso primero.

---

## 4. Uso

```bash
npm start -- "Una tormenta eléctrica amenaza la ciudad flotante" "Aerópolis, un archipiélago de islas que flotan sobre las nubes" nostalgia miedo esperanza
```

- Las **comillas** son obligatorias en la situación y en el mundo: sin ellas cada palabra llega como un argumento distinto.
- El **doble guion** `--` es obligatorio: le dice a npm que los argumentos son para el programa, no para npm.

Salida esperada (con la clave de voz configurada):

```
Paso 1: mundo guardado en data/mundo_62ed257a.json
Paso 2: verso guardado en versos/mundo_62ed257a.txt
Paso 3: audio guardado en audios/mundo_62ed257a.wav (54.3 KB)
Listo. Escucha la carpeta audios/
```

Si ejecutas **el mismo comando otra vez**, no se llama a ninguna API:

```
Paso 1: mundo guardado en data/mundo_62ed257a.json
Paso 2: el verso ya existía, no se llamó al modelo de texto.
Paso 3: el audio ya existía, no se llamó al modelo de voz.
Listo. Escucha la carpeta audios/
```

### Ejecuciones reales incluidas en `evidencias/`

```
$ npm start -- "Una tormenta eléctrica amenaza la ciudad flotante" "Aerópolis, un archipiélago de islas que flotan sobre las nubes" nostalgia miedo esperanza
Paso 1: mundo guardado en data/mundo_62ed257a.json
Paso 2: verso guardado en versos/mundo_62ed257a.txt
Error: Falta la variable VOZ_API_KEY en el archivo .env.

$ cat versos/mundo_62ed257a.txt
Above Aeropolis, thunder shakes the cloudbound isles;
old winds hum, dark lightning nears, and dawn holds fast.

$ npm start -- "Un faro abandonado despierta en el fondo del mar" "Ámbar, una ciudad sumergida que brilla con peces de luz" soledad asombro culpa
Paso 1: mundo guardado en data/mundo_f5d0a858.json
Paso 2: verso guardado en versos/mundo_f5d0a858.txt

$ cat versos/mundo_f5d0a858.txt
Beneath Amber’s glow, a lonely lighthouse opens its salt-blind eye;
fish of light crown its guilt with wonder.
```

Los dos versos son distintos porque el id y el JSON son distintos. El audio de estos dos mundos se genera al pegar la clave de voz y volver a ejecutar: el programa reutiliza el `.txt` y solo hace el paso 3.

---

## 5. Estructura del proyecto

```
versos-ia/
├── src/
│   ├── index.js      # orquesta los pasos 1 a 3 y muestra los mensajes
│   ├── mundo.js      # valida argumentos, crea el objeto y guarda/lee el JSON
│   ├── verso.js      # consulta al modelo de lenguaje (fetch)
│   ├── voz.js        # consulta al modelo de voz (fetch) y devuelve bytes
│   └── config.js     # carga .env, lee la configuración y hace la petición HTTP
├── pruebas/
│   └── mock-servidor.js  # servidor local para probar sin gastar cuota
├── evidencias/       # transcripciones de las ejecuciones y de los errores
├── data/             # JSON de cada mundo        (ignorada por Git)
├── versos/           # versos en .txt            (ignorada por Git)
├── audios/           # audios en .wav            (ignorada por Git)
├── .env              # claves reales             (ignorada por Git)
├── .env.example      # plantilla sin claves
├── .gitignore
├── package.json
├── PROMPT.md         # declaración y proceso de uso de IA
└── README.md
```

El proyecto usa **CommonJS** en todos los archivos (`require` / `module.exports`), sin mezclar sistemas de módulos.

---

## 6. ¿Cómo funciona cada archivo?

### 6.1 `src/index.js` — el orquestador

Es el archivo que ejecuta `npm start`. No sabe llamar APIs: solo ordena los pasos, decide si hay que llamar o reutilizar y presenta los mensajes.

1. **Paso 1:** `crearMundo(process.argv.slice(2))` valida y construye el objeto; `guardarMundo()` lo escribe. Después **vuelve a leerlo del disco** con `leerMundo(rutaJson)` y trabaja con esa copia, no con el objeto en memoria.
2. **Paso 2:** si `versos/mundo_<id>.txt` ya existe (`fs.existsSync`), lee el archivo y avisa que no llamó al modelo; si no existe, llama a `escribirVerso()`, crea la carpeta `versos/` y guarda el texto.
3. **Paso 3:** si `audios/mundo_<id>.wav` ya existe, no llama al modelo de voz. Si no, **lee el verso del `.txt`**, llama a `generarVoz()` y escribe los bytes con `fs.writeFileSync(rutaAudio, bytes)` — sin `'utf-8'`.

El manejo de errores está en `main().catch(...)`:

```js
main().catch((error) => {
  if (error instanceof ErrorAmigable) console.error(`Error: ${error.message}`);
  else console.error(`Error inesperado: ${error.message}`);
  ...
  process.exitCode = 1;
});
```

- Nunca se imprime la pila técnica ni una clave.
- Si el fallo ocurre en el paso 2 o 3, avisa que **los archivos anteriores se conservan** y que basta volver a ejecutar el mismo comando para continuar donde quedó.
- `process.exitCode = 1` hace que el comando termine con error, sin matar el proceso a la fuerza.

### 6.2 `src/mundo.js` — argumentos, JSON y rutas

Responsabilidades:

- **Rutas absolutas desde el archivo**, no desde la carpeta donde se ejecuta:

  ```js
  const RAIZ = path.join(__dirname, '..');
  const DIR_DATOS = path.join(RAIZ, 'data');
  ```

  Así `npm start` funciona igual desde cualquier carpeta.

- **`validarArgumentos(args)`** comprueba las tres reglas del taller y lanza un `ErrorAmigable` con `esDeUso = true`:
  1. deben llegar exactamente **5** argumentos;
  2. ninguno puede estar vacío ni tener solo espacios (`trim() === ''`);
  3. los **3 sentimientos** deben ser distintos, comparando en minúsculas (`nostalgia`, `Nostalgia` y `NOSTALGIA` cuentan como el mismo).
- **`crearMundo(args)`** arma el objeto con `id`, `situacion`, `mundo`, `sentimientos` y `creadoEn`, y calcula el id:

  ```js
  const id = objectHash({ situacion, mundo, sentimientos }).slice(0, 8);
  ```

  `creadoEn` **no** entra en el hash. Si entrara, el id cambiaría en cada ejecución y nunca se podrían reutilizar el verso ni el audio.
- **`guardarMundo(mundo)`** crea la carpeta con `fs.mkdirSync(ruta, { recursive: true })` y escribe con `JSON.stringify(mundo, null, 2)`.
- **`leerMundo(ruta)`** hace `readFileSync(..., 'utf-8')` + `JSON.parse` y revisa que el JSON tenga los campos mínimos.
- **`rutaMundo`, `rutaVerso`, `rutaAudio`** y **`rutaRelativa`** (para imprimir `data/mundo_x.json` en vez de una ruta larga de Windows).

Ejemplo del JSON generado:

```json
{
  "id": "62ed257a",
  "situacion": "Una tormenta eléctrica amenaza la ciudad flotante",
  "mundo": "Aerópolis, un archipiélago de islas que flotan sobre las nubes",
  "sentimientos": ["nostalgia", "miedo", "esperanza"],
  "creadoEn": "2026-12-01T18:06:53.916Z"
}
```

### 6.3 `src/config.js` — `.env`, configuración y peticiones

- **`cargarEnv()`** carga el `.env` una sola vez con `process.loadEnvFile(ruta)`. Si el archivo no existe, no revienta: usa las variables del sistema.
- **`configTexto()`** devuelve `url`, `modelo`, `apiKey` e `idioma`. Reclama la clave solo cuando el servicio la necesita (Pollinations y el servidor de pruebas local no la usan).
- **`configVoz()`** devuelve además `esCloudflare` (detectado por la URL), que cambia el cuerpo de la petición y hace que `VOZ_MODELO` sea opcional, porque el modelo viaja dentro de la URL.
- **`pedir(url, opciones, timeoutMs)`** es el único lugar donde se llama a `fetch`. Aquí se concentran `AbortSignal.timeout`, `respuesta.ok` y la traducción de errores:

  ```js
  respuesta = await fetch(url, { ...opciones, signal: AbortSignal.timeout(timeoutMs) });
  ```

  | Situación | Cómo se reconoce | Mensaje |
  | --- | --- | --- |
  | Clave inválida | 401 / 403 | «La API key no es válida o no tiene permisos…» |
  | Límite de uso | 402 / 429 | «Superaste el límite gratuito…» + `retry-after` |
  | Modelo o URL malos | 404 / 410 | «El modelo o la URL no existen…» |
  | Petición rechazada | 400 | «El servicio rechazó la petición…» |
  | Sin conexión | `TypeError` | «No se pudo conectar…» |
  | Tiempo agotado | `TimeoutError` | «El servicio tardó demasiado en responder.» |

- **`ocultarClaves(texto)`** reemplaza por `***` cualquier valor del entorno cuyo nombre contenga `KEY`, `TOKEN` o `SECRET`. Se aplica al detalle del error, así una clave nunca se imprime aunque el servicio la repita en su respuesta.
- **`ErrorAmigable`** es una clase de error con el mensaje ya redactado en español; `index.js` la distingue para no mostrar detalles técnicos.

### 6.4 `src/verso.js` — el modelo de lenguaje

- **`mensajeSistema(idioma)`** es el mensaje `role: 'system'`. Se construye con un template literal que inserta `VERSO_IDIOMA` y exige: un solo verso de 2 a 4 líneas, máximo 180 caracteres, imágenes y metáforas, los tres sentimientos sugeridos (no listados), y sin título, markdown, comillas, corchetes, emojis ni notas.
- El **mensaje del usuario** es el JSON del mundo: `JSON.stringify(mundo)`.
- **`escribirVerso(mundo)`** (async) hace el `POST` con `Content-Type: application/json` y `Authorization: Bearer <clave>` (solo si el servicio usa clave), con `AbortSignal.timeout(30000)`.
- **Validaciones de la respuesta:**
  - si no es JSON → error explicado;
  - si `choices[0].message.content` no existe o está vacío → `Error`;
  - si supera los **200 caracteres** (el límite del servicio de voz), se recorta en el último salto de línea que quepa (`lastIndexOf('\n', 200)`) o con `slice(0, 200)` y se avisa por consola: `Aviso: el modelo devolvió N caracteres… Se recortó el verso.`
- **`limpiar()`** quita bloques de código y comillas que algunos modelos agregan, porque la voz leería esos símbolos en voz alta.
- Este módulo **no escribe archivos**: solo devuelve el texto. Guardarlo es tarea de `index.js`.

### 6.5 `src/voz.js` — el modelo de texto a voz

- **`cuerpoDeLaPeticion(verso, cfg)`** arma un cuerpo u otro según el servicio:
  - Groq: `{ model, input, voice, response_format: "wav" }`;
  - Cloudflare: `{ text, speaker, encoding: "linear16", container: "wav" }`.
- **`generarVoz(verso)`** (async) hace el `POST` con `AbortSignal.timeout(60000)` (el audio tarda más que el texto) y devuelve un `Buffer` con los bytes.
- **Cómo llegan los bytes**, los dos casos:
  - habitual: la API responde `audio/wav` → `Buffer.from(await respuesta.arrayBuffer())`;
  - alternativo (Cloudflare en algunos casos): responde `application/json` con el audio en **base64** → `Buffer.from(base64, 'base64')`.

  ```js
  const bytes = Buffer.from(await respuesta.arrayBuffer());
  fs.writeFileSync(rutaAudio, bytes); // sin 'utf-8': es audio binario
  ```
- **Validaciones:** `respuesta.ok` (en `pedir`), bytes no vacíos y que empiecen por `RIFF` (`bytes.toString('ascii', 0, 4) === 'RIFF'`). Esa marca la tiene todo WAV; si falta, se está guardando un mensaje de error disfrazado de audio.
- Este módulo **no escribe archivos**: devuelve el `Buffer`.

### 6.6 `pruebas/mock-servidor.js` — pruebas sin cuota

Servidor HTTP local que imita las dos APIs. Permite comprobar el programa completo (incluido el WAV y los errores) sin claves y sin gastar cuota:

```bash
npm run mock   # queda escuchando en http://localhost:8787
```

Rutas: `POST /texto`, `POST /audio`, `POST /audio-base64`, `?largo=1` (verso de más de 200 caracteres) y `?estado=401|400|429` (errores simulados).

En `.env`, para apuntar al mock:

```env
TEXTO_URL=http://localhost:8787/texto
VOZ_URL=http://localhost:8787/audio
```

La voz del mock es un WAV de silencio: sirve para verificar el flujo y la validez del archivo, no para escuchar poesía. **No se usa en la entrega real.**

---

## 7. Validaciones y mensajes de error

| Situación | Cómo se reconoce | Mensaje que muestra el programa | Evidencia |
| --- | --- | --- | --- |
| Faltan o sobran argumentos | `args.length !== 5` | «Se esperaban 5 argumentos…» + uso + ejemplo | terminal |
| Argumento vacío | `trim() === ''` | «El mundo no puede estar vacío ni tener solo espacios.» | terminal |
| Sentimientos repetidos | comparación en minúsculas | «…"nostalgia" está repetido.» | terminal |
| Clave inválida | 401 / 403 | «La API key no es válida o no tiene permisos…» | `evidencias/04b-error-401-clave.txt` |
| URL inexistente | 404 / 410 | «El modelo o la URL no existen…» | `evidencias/04c-error-404-url.txt` |
| Sin conexión | `fetch` lanza `TypeError` | «No se pudo conectar…» | `evidencias/04d-error-conexion.txt` |
| Límite gratuito | 402 / 429 | «Superaste el límite gratuito… reintentar en 10 …» | `evidencias/04a-error-402-limite-real.txt` |
| Tiempo agotado | `error.name === 'TimeoutError'` | «El servicio tardó demasiado en responder.» | probado con un endpoint lento |
| Falta una clave | variable vacía en `.env` | «Falta la variable VOZ_API_KEY en el archivo .env…» | `evidencias/02-ejecucion-mundo-2.txt` |

Todos los casos terminan con `process.exitCode = 1` y sin errores técnicos ilegibles.

---

## 8. Ahorro de cuota y resultados parciales

La cuota gratuita es limitada, así que el programa **nunca repite trabajo**:

- Si `versos/mundo_<id>.txt` existe, lee el archivo y no llama al modelo de texto.
- Si `audios/mundo_<id>.wav` existe, no llama al modelo de voz.
- Lo que se comprueba es el **archivo**, no el objeto en memoria.
- Si un paso falla, los archivos de los pasos anteriores quedan en disco. Al corregir el problema y repetir el mismo comando, el programa continúa desde el paso que faltaba.
- Por eso el `id` se calcula sin la fecha: los mismos datos deben dar siempre el mismo id.

**No ejecutes el programa dentro de un ciclo**: cada ejecución con archivos nuevos gasta cuota.

---

## 9. Seguridad de las claves

- Las claves viven **solo** en `.env`, que está en `.gitignore`.
- `src/` nunca contiene claves: se leen con `process.env`.
- `.env.example` tiene los mismos nombres de variable, sin valores reales.
- Los mensajes de error nunca imprimen la clave: `ocultarClaves()` la reemplaza por `***`.
- `git ls-files` no muestra `.env`:

```
$ git ls-files
.gitignore
.env.example
PROMPT.md
README.md
evidencias/...
package-lock.json
package.json
pruebas/mock-servidor.js
src/config.js
src/index.js
src/mundo.js
src/verso.js
src/voz.js
```

---

## 10. `npm publish --dry-run` y el experimento con `.gitignore`

`npm publish --dry-run` arma el paquete y lista los archivos **sin publicar nada**. Como no hay `.npmignore`, npm usa `.gitignore` para decidir qué excluir.

### 10.1 Con `.gitignore` (correcto)

```
npm notice Tarball Contents
npm notice 2.5kB .env.example
npm notice 555B evidencias/01-ejecucion-mundo-1.txt
npm notice 570B package.json
npm notice 5.0kB pruebas/mock-servidor.js
npm notice 6.2kB src/config.js
npm notice 3.1kB src/index.js
npm notice 4.8kB src/mundo.js
npm notice 3.8kB src/verso.js
npm notice 3.0kB src/voz.js
npm notice total files: 11
```

No aparece `.env`, ni `data/`, ni `versos/`, ni `audios/`. ✔

### 10.2 Experimento: renombrar `.gitignore` a `.gitignore.off`

```
npm notice Tarball Contents
npm notice 431B .env
npm notice 2.5kB .env.example
npm notice 41B .gitignore.off
npm notice 284B data/mundo_62ed257a.json
npm notice 555B evidencias/01-ejecucion-mundo-1.txt
npm notice 112B versos/mundo_62ed257a.txt
npm notice 570B package.json
npm notice total files: 16
```

**Qué pasó:** sin `.gitignore`, npm ya no tiene de dónde sacar la lista de exclusiones y empaqueta **todo** lo que hay en la carpeta, incluido **`.env` con las claves reales**, la data de los mundos y los versos generados.

**Por qué es peligroso:** publicar ese paquete dejaría tus claves en el registro público de npm. Cualquiera podría descargarlas y gastar tu cuota (o tu dinero). Una clave publicada debe considerarse **comprometida**: hay que revocarla en la consola del servicio y crear otra. Por eso:

- el `.gitignore` no se toca ni se renombra en un proyecto real;
- las claves viven en `.env`, nunca en el código;
- antes de publicar se revisa la lista del `--dry-run`.

> Detalle importante: npm **siempre** excluye `node_modules/`, aunque no haya `.gitignore`. Pero `.env`, `data/`, `versos/` y `audios/` no los excluye nadie si falta el archivo.
>
> Ojo también con las **copias** del `.env` (`.env.backup`, `.env.local`, `.env.old`): `.gitignore` solo ignora el nombre exacto `.env`. Si haces una copia, bórrala antes de publicar o de hacer commit.

**Los dos resultados están en** `evidencias/05-publish-dry-run-con-gitignore.txt` y `evidencias/06-publish-dry-run-sin-gitignore.txt`. Después del experimento, el archivo se restauró a `.gitignore`.

---

## 11. Uso de IA

El proceso completo está declarado en [`PROMPT.md`](./PROMPT.md): herramienta, modelo, el prompt inicial literal, las iteraciones, los cambios propios, una línea de código explicada y un error resuelto. Ninguna clave aparece en ese archivo.

---

## 12. Preguntas de reflexión

**1. ¿Por qué el id se calcula sin la fecha? ¿Qué pasaría si la incluyeras?**
Porque el id es la identidad del mundo: los mismos datos deben dar siempre el mismo nombre de archivo. Si `creadoEn` entrara en el hash, cada ejecución generaría un id nuevo y el programa no encontraría el `.txt` ni el `.wav` anteriores: volvería a llamar a las APIs y gastaría cuota en cada intento.

**2. ¿Por qué el idioma del verso debe coincidir con el de la voz?**
Porque el modelo de voz no traduce: convierte en sonido los caracteres que recibe. Un verso en español leído por Orpheus (inglés) suena con acento extraño, sílabas inventadas y partes ininteligibles; un verso en inglés leído por Aura-2 en español suena igual de mal. Por eso `VERSO_IDIOMA` y el servicio de voz se eligen juntos.

**3. ¿Qué diferencia hay entre una respuesta JSON de texto y una con los bytes de un audio? ¿Qué es base64?**
La respuesta de texto es texto UTF-8 que se puede leer, cortar y guardar con `'utf-8'`; la de audio son datos binarios (ondas codificadas) que solo tienen sentido si se guardan byte por byte con `Buffer` y `writeFileSync` sin codificación. **Base64** es una forma de representar esos bytes como caracteres seguros (A–Z, a–z, 0–9, `+`, `/`) para poder meterlos dentro de un JSON; al recibirlos hay que reconstruir los bytes con `Buffer.from(texto, 'base64')`.

**4. ¿Qué pasaría si guardas el audio con `'utf-8'`? ¿Por qué?**
El archivo quedaría dañado y no se reproduciría (o sonaría como ruido). `'utf-8'` intenta interpretar los bytes como texto: los valores que no forman caracteres válidos se sustituyen por otros bytes, la cabecera `RIFF` se corrompe y el reproductor ya no reconoce el WAV. Los binarios se escriben **sin** codificación.

**5. ¿Qué pasos consumen cuota gratuita y cómo evitaste repetirlos?**
Consumen cuota el paso 2 (modelo de texto) y el paso 3 (modelo de voz); el paso 1 solo escribe un archivo local. Para no repetirlos, antes de llamar se comprueba con `fs.existsSync` si ya existen `versos/mundo_<id>.txt` y `audios/mundo_<id>.wav`, y el id se calcula sin la fecha para que siempre sea el mismo. Así, repetir el comando no gasta nada.

**6. ¿Qué fue lo más difícil de pedirle a la IA y qué tuviste que corregir tú?**
Lo más difícil fue que respetara las restricciones del taller: la IA tiende a proponer `dotenv`, `axios` o SDK de proveedores. Hubo que revisar cada archivo para que solo usara `fs` síncrono, `path`, `object-hash`, `fetch` y `process.loadEnvFile`, y comprobar que el id no incluyera la fecha ni que el audio se guardara con `'utf-8'`.

---

## 13. Evidencias incluidas

| Archivo | Qué muestra |
| --- | --- |
| `evidencias/01-ejecucion-mundo-1.txt` | Ejecución del mundo 1 (JSON + verso reales). |
| `evidencias/02-ejecucion-mundo-2.txt` | Ejecución del mundo 2 (JSON + verso reales). |
| `evidencias/03-segunda-ejecucion.txt` | Mismo comando: el verso se reutiliza. |
| `evidencias/04a-error-402-limite-real.txt` | Error real de cuota (`402 FREE_LIMIT`) con `retry-after`. |
| `evidencias/04b-error-401-clave.txt` | Error real 401 de Groq con clave inválida. |
| `evidencias/04c-error-404-url.txt` | Error real 404 con URL inexistente. |
| `evidencias/04d-error-conexion.txt` | Error de red (`TypeError` de `fetch`). |
| `evidencias/05-publish-dry-run-con-gitignore.txt` | `npm publish --dry-run` correcto. |
| `evidencias/06-publish-dry-run-sin-gitignore.txt` | El mismo comando sin `.gitignore`: aparece el `.env`. |

> Las capturas de pantalla del audio (duración en el reproductor) y de `git ls-files` debes tomarlas tú en tu equipo, porque dependen de tu clave y de tu explorador de archivos. Los textos de esta carpeta son las transcripciones de las ejecuciones reales.

---

## 14. Cambios para la sustentación

Los ejercicios típicos se resuelven tocando un solo punto del código:

| Cambio pedido | Dónde se hace |
| --- | --- |
| Recibir **5 sentimientos** | `validarArgumentos` (`args.length !== 7`), `crearMundo` (arreglo de 5) y el mensaje de sistema en `verso.js`. |
| Agregar el campo `epoca` | `crearMundo` (agregarlo al objeto y al hash), `leerMundo` (validación) y `mensajeSistema` (pedir que lo evoque). |
| Verso en forma de **haiku** | Solo el texto de `mensajeSistema`: 5-7-5 sílabas, 3 líneas. |
| Cambiar la **voz** | `VOZ_NOMBRE` en `.env`. El audio no se regenera porque el archivo ya existe: **borra `audios/mundo_<id>.wav`** para volver a llamar a la API. |
| Cambiar el **modelo** | `TEXTO_MODELO`/`VOZ_MODELO` en `.env`; hay que borrar `versos/` o `audios/` para ver el cambio. |

Entender esto es entender el programa: `index.js` decide, `mundo.js` guarda datos, `verso.js` pide texto, `voz.js` pide audio y `config.js` habla con la red y con el `.env`.

---

## 15. Errores frecuentes

| Síntoma | Causa probable |
| --- | --- |
| `Cannot read properties of undefined (reading '0')` | La API de texto devolvió un error y la respuesta no trae `choices`. |
| `410 Gone ... end of life` | El modelo de NVIDIA fue retirado: elige uno vigente. |
| `400` al pedir la voz | Verso de más de 200 caracteres, o `VOZ_MODELO` / `VOZ_NOMBRE` mal escritos. |
| `402 FREE_LIMIT` | Límite de Pollinations: espera el tiempo que indica `retry-after`. |
| `401` / `403` | Clave mal copiada (con espacios o comillas) o sin permisos para Workers AI. |
| El audio no se reproduce | Se guardó con `'utf-8'`, o se guardó el JSON de error en vez de los bytes. |
| La voz suena ininteligible | `VERSO_IDIOMA` no coincide con el idioma de la voz. |
| La voz lee símbolos o títulos | El verso trae markdown o comillas: refuerza el mensaje de sistema. |
| El id cambia en cada ejecución | Se incluyó `creadoEn` en el hash. |
| «Se esperaban 5 argumentos y llegaron 8» | Faltan comillas en la situación o en el mundo. |
| `npm start` ignora los argumentos | Falta el doble guion `--`. |
| `TypeError: fetch failed` | Sin internet, URL mal escrita o un proxy bloqueando. |

---

## 16. Antes de entregar

1. `grep -r "gsk_\|nvapi-" . --exclude-dir=node_modules` no devuelve nada.
2. `.env` está en `.gitignore` y no aparece en `git ls-files`.
3. Al clonar, `npm install`, copiar `.env.example` a `.env` y `npm start` funciona.
4. `PROMPT.md` está completo y sin claves.
5. Hay al menos 6 commits con mensajes claros.
