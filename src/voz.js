// src/voz.js
// Paso 3: enviar el verso al modelo de texto a voz y devolver los bytes del audio.
const { configVoz, pedir, ErrorAmigable } = require('./config');

const TIMEOUT_MS = 60000; // generar audio tarda más que generar texto

/**
 * Cada servicio espera un cuerpo distinto:
 * - Groq Orpheus: model, input, voice y response_format.
 * - Cloudflare Aura-2: text, speaker, encoding y container (el modelo va en la URL).
 */
function cuerpoDeLaPeticion(verso, cfg) {
  if (cfg.esCloudflare) {
    return {
      text: verso,
      speaker: cfg.nombre,
      encoding: 'linear16',
      container: 'wav',
    };
  }

  return {
    model: cfg.modelo,
    input: verso,
    voice: cfg.nombre,
    response_format: 'wav',
  };
}

/**
 * Extrae el audio cuando el servicio responde un JSON con el audio en base64
 * (Cloudflare lo hace así en algunos modelos). Si no lo encuentra, avisa.
 */
function audioDesdeJson(datos) {
  const base64 = datos?.result?.audio ?? datos?.audio ?? (typeof datos?.result === 'string' ? datos.result : null);

  if (typeof base64 !== 'string' || base64 === '') {
    throw new ErrorAmigable(
      'El servicio de voz respondió con JSON y no se encontró el audio. ' +
        'Revisa que VOZ_URL apunte al endpoint de texto a voz correcto.'
    );
  }

  return Buffer.from(base64, 'base64');
}

/**
 * Consulta el modelo de voz y devuelve un Buffer con los bytes del WAV.
 * No guarda archivos: de eso se encarga index.js.
 */
async function generarVoz(verso) {
  const cfg = configVoz();

  const cabeceras = { 'Content-Type': 'application/json' };
  if (!cfg.sinClave && cfg.apiKey) {
    cabeceras.Authorization = `Bearer ${cfg.apiKey}`;
  }

  const respuesta = await pedir(
    cfg.url,
    { method: 'POST', headers: cabeceras, body: JSON.stringify(cuerpoDeLaPeticion(verso, cfg)) },
    TIMEOUT_MS
  );

  const tipo = (respuesta.headers.get('content-type') || '').toLowerCase();
  let bytes;

  if (tipo.includes('application/json')) {
    // Caso alternativo: el audio viene como texto base64 dentro de un JSON.
    let datos;
    try {
      datos = await respuesta.json();
    } catch {
      throw new ErrorAmigable('El servicio de voz devolvió un JSON que no se pudo leer.');
    }
    bytes = audioDesdeJson(datos);
  } else {
    // Caso habitual: los bytes del audio llegan directamente.
    bytes = Buffer.from(await respuesta.arrayBuffer());
  }

  if (bytes.length === 0) {
    throw new ErrorAmigable('El servicio de voz devolvió un audio vacío.');
  }

  // Todo WAV empieza con la marca RIFF. Así evitamos guardar un texto de error
  // como si fuera un audio (y después un archivo que no se reproduce).
  const marca = bytes.toString('ascii', 0, 4);
  if (marca !== 'RIFF') {
    throw new ErrorAmigable(
      'El servicio de voz no devolvió un WAV válido (la respuesta no empieza por RIFF). ' +
        'Revisa VOZ_MODELO, VOZ_NOMBRE y el formato pedido (response_format/container = wav).'
    );
  }

  return bytes;
}

module.exports = { generarVoz };
