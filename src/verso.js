// src/verso.js
// Paso 2: enviar el JSON del mundo al modelo de lenguaje y devolver el verso.
const { configTexto, pedir, ErrorAmigable } = require('./config');

const TIMEOUT_MS = 30000; // el texto es rápido; 30 s es de sobra
const MAX_PEDIDO = 180; // lo que le pedimos al modelo
const MAX_RECIBIDO = 200; // el límite duro del servicio de voz

/**
 * Mensaje de sistema: le dice al modelo exactamente qué escribir.
 * El idioma se inserta con un template literal desde VERSO_IDIOMA.
 */
function mensajeSistema(idioma) {
  return `Eres un poeta que escribe versos para las pantallas de carga de un videojuego.
Recibirás un JSON con una situación, un mundo imaginario y tres sentimientos.

Escribe UN solo verso literario de 2 a 4 líneas, en este idioma: ${idioma}.

Reglas obligatorias:
1. Máximo ${MAX_PEDIDO} caracteres en total, contando espacios y saltos de línea.
2. Evoca la situación y el mundo con imágenes y metáforas; no los expliques ni cuentes una historia.
3. Sugiere los tres sentimientos con imágenes, sin nombrarlos como una lista.
4. Sin título, sin markdown, sin comillas, sin corchetes, sin emojis y sin notas aclaratorias.
5. Responde únicamente con el verso: una voz lo leerá en voz alta tal como lo escribas.`;
}

/** Quita bloques de código y comillas que a veces agrega el modelo. */
function limpiar(texto) {
  return texto
    .trim()
    .replace(/^```[a-z]*\s*/i, '')
    .replace(/```$/, '')
    .trim()
    .replace(/^["“»']+/, '')
    .replace(/["“«']+$/, '')
    .trim();
}

/**
 * Si el verso supera los 200 caracteres, lo corta en el último salto de línea
 * que quepa; si no hay salto de línea, corta a 200. Avisa al usuario.
 */
function recortar(verso) {
  console.warn(
    `Aviso: el modelo devolvió ${verso.length} caracteres y la voz admite ${MAX_RECIBIDO}. Se recortó el verso.`
  );

  const corte = verso.lastIndexOf('\n', MAX_RECIBIDO);
  if (corte > 0) return verso.slice(0, corte).trim();
  return verso.slice(0, MAX_RECIBIDO).trim();
}

/**
 * Consulta el modelo de texto y devuelve el verso como texto plano.
 * No guarda archivos: de eso se encarga index.js.
 */
async function escribirVerso(mundo) {
  const cfg = configTexto();

  const cabeceras = { 'Content-Type': 'application/json' };
  if (!cfg.sinClave && cfg.apiKey) {
    cabeceras.Authorization = `Bearer ${cfg.apiKey}`;
  }

  // El mensaje del usuario es el contenido del JSON leído del archivo.
  const cuerpo = {
    model: cfg.modelo,
    messages: [
      { role: 'system', content: mensajeSistema(cfg.idioma) },
      { role: 'user', content: JSON.stringify(mundo) },
    ],
  };

  const respuesta = await pedir(
    cfg.url,
    { method: 'POST', headers: cabeceras, body: JSON.stringify(cuerpo) },
    TIMEOUT_MS
  );

  // Se lee como texto primero para poder mostrar un detalle útil si no es JSON.
  const textoRespuesta = await respuesta.text();
  let datos;

  try {
    datos = JSON.parse(textoRespuesta);
  } catch {
    throw new ErrorAmigable(
      'La respuesta del modelo de texto no es un JSON válido. Revisa que TEXTO_URL apunte al endpoint correcto.'
    );
  }

  if (datos && datos.error) {
    throw new ErrorAmigable(`El modelo de texto devolvió un error: ${datos.error.message || datos.error}`);
  }

  const contenido = datos?.choices?.[0]?.message?.content;

  if (typeof contenido !== 'string' || contenido.trim() === '') {
    throw new ErrorAmigable(
      'El modelo de texto no devolvió ningún verso. Revisa TEXTO_MODELO y el cuerpo de la petición.'
    );
  }

  let verso = limpiar(contenido);

  if (verso === '') {
    throw new ErrorAmigable('El modelo de texto devolvió una respuesta vacía.');
  }

  if (verso.length > MAX_RECIBIDO) {
    verso = recortar(verso);
  }

  return verso;
}

module.exports = { escribirVerso, mensajeSistema };
