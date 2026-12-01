// src/config.js
// Paso 0: cargar el archivo .env, leer la configuración de los servicios,
// hacer la petición HTTP con timeout y traducir los errores al español.
const fs = require('node:fs');
const path = require('node:path');

/**
 * Error con un mensaje ya redactado en español, listo para mostrar al usuario.
 * Se usa en todos los módulos para no filtrar errores técnicos incomprensibles.
 */
class ErrorAmigable extends Error {
  constructor(mensaje, esDeUso = false) {
    super(mensaje);
    this.name = 'ErrorAmigable';
    this.esDeUso = esDeUso; // true = el problema es el comando escrito
  }
}

let entornoCargado = false;

/**
 * Carga el archivo .env de la raíz del proyecto con process.loadEnvFile.
 * Se llama una sola vez, aunque se consulte la configuración varias veces.
 */
function cargarEnv() {
  if (entornoCargado) return;
  entornoCargado = true;

  const ruta = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(ruta)) return; // sin .env se usan las variables del sistema

  try {
    process.loadEnvFile(ruta);
  } catch (error) {
    throw new ErrorAmigable(`No se pudo leer el archivo .env: ${error.message}`);
  }
}

/** Lee una variable del entorno y le quita los espacios de los extremos. */
function leer(nombre, porDefecto = '') {
  const valor = process.env[nombre];
  if (valor === undefined || valor === null) return porDefecto;
  return String(valor).trim();
}

/** Lanza un mensaje claro si una variable obligatoria está vacía. */
function requerir(nombre, valor) {
  if (valor === '') {
    throw new ErrorAmigable(
      `Falta la variable ${nombre} en el archivo .env. ` +
        'Copia .env.example a .env y pega tu clave (sin comillas ni espacios).'
    );
  }
  return valor;
}

/**
 * Configuración del modelo de TEXTO.
 * Pollinations funciona sin clave; Groq y NVIDIA sí la necesitan.
 */
function configTexto() {
  cargarEnv();

  const url = requerir('TEXTO_URL', leer('TEXTO_URL'));
  const modelo = requerir('TEXTO_MODELO', leer('TEXTO_MODELO'));
  const apiKey = leer('TEXTO_API_KEY');
  // Pollinations y el servidor local de pruebas (pruebas/) no usan clave.
  const sinClave = /pollinations|localhost|127\.0\.0\.1/i.test(url);

  if (!sinClave) requerir('TEXTO_API_KEY', apiKey);

  return {
    url,
    modelo,
    apiKey,
    sinClave,
    idioma: leer('VERSO_IDIOMA', 'español'),
  };
}

/**
 * Configuración del modelo de VOZ.
 * - Groq Orpheus: el modelo va en el cuerpo de la petición.
 * - Cloudflare Aura-2: el modelo va dentro de la URL.
 */
function configVoz() {
  cargarEnv();

  const url = requerir('VOZ_URL', leer('VOZ_URL'));
  const apiKey = leer('VOZ_API_KEY');
  const esCloudflare = /cloudflare\.com/i.test(url);
  const sinClave = /localhost|127\.0\.0\.1|pollinations/i.test(url);

  if (!sinClave) requerir('VOZ_API_KEY', apiKey);

  const modelo = leer('VOZ_MODELO');
  if (!esCloudflare) requerir('VOZ_MODELO', modelo);

  return {
    url,
    apiKey,
    sinClave,
    esCloudflare,
    modelo,
    nombre: leer('VOZ_NOMBRE', esCloudflare ? 'aquila' : 'hannah'),
    idioma: leer('VERSO_IDIOMA', 'español'),
  };
}

/** Reemplaza por *** cualquier valor de una variable que parezca una clave. */
function ocultarClaves(texto) {
  let limpio = String(texto);
  for (const [nombre, valor] of Object.entries(process.env)) {
    if (!/KEY|TOKEN|SECRET/i.test(nombre)) continue;
    if (!valor || valor.length < 6) continue;
    limpio = limpio.split(valor).join('***');
  }
  return limpio;
}

/** Recorta un texto largo para que el detalle del error sea legible. */
function recortar(texto, maximo = 300) {
  const limpio = String(texto).replace(/\s+/g, ' ').trim();
  return limpio.length > maximo ? `${limpio.slice(0, maximo)}…` : limpio;
}

/**
 * Traduce un estado HTTP a un mensaje entendible, según la tabla del taller.
 */
function mensajeHttp(status, detalle = '', reintentarEn = '') {
  let mensaje;

  if (status === 401 || status === 403) {
    mensaje = 'La API key no es válida o no tiene permisos. Revisa tu archivo .env.';
  } else if (status === 402 || status === 429) {
    mensaje =
      'Superaste el límite gratuito. Espera un momento antes de volver a intentarlo.' +
      (reintentarEn ? ` El servicio pide reintentar en ${reintentarEn} (encabezado retry-after).` : '');
  } else if (status === 404 || status === 410) {
    mensaje =
      'El modelo o la URL no existen. Revisa TEXTO_URL, VOZ_URL, TEXTO_MODELO o VOZ_MODELO en tu .env ' +
      '(los proveedores retiran modelos con el tiempo).';
  } else if (status === 400) {
    mensaje =
      'El servicio rechazó la petición. Revisa el modelo, la voz o que el verso no supere los 200 caracteres.';
  } else if (status >= 500) {
    mensaje = 'El servicio está teniendo problemas. Inténtalo de nuevo en unos minutos.';
  } else {
    mensaje = `El servicio respondió con un error ${status}.`;
  }

  if (detalle) {
    mensaje += `\n   Detalle del servicio: ${recortar(ocultarClaves(detalle))}`;
  }

  return mensaje;
}

/**
 * Hace la petición con fetch nativo, aplica timeout con AbortSignal.timeout
 * y convierte los fallos de red y de estado en mensajes en español.
 */
async function pedir(url, opciones, timeoutMs) {
  let respuesta;

  try {
    respuesta = await fetch(url, { ...opciones, signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      throw new ErrorAmigable('El servicio tardó demasiado en responder. Revisa tu conexión o inténtalo de nuevo.');
    }
    if (error instanceof TypeError) {
      throw new ErrorAmigable('No se pudo conectar. Revisa tu internet o la URL del archivo .env.');
    }
    throw new ErrorAmigable(`No se pudo completar la petición: ${ocultarClaves(error.message)}`);
  }

  if (!respuesta.ok) {
    const detalle = await respuesta.text().catch(() => '');
    const reintentarEn = respuesta.headers.get('retry-after') || '';
    throw new ErrorAmigable(mensajeHttp(respuesta.status, detalle, reintentarEn));
  }

  return respuesta;
}

module.exports = {
  ErrorAmigable,
  cargarEnv,
  configTexto,
  configVoz,
  mensajeHttp,
  pedir,
};
