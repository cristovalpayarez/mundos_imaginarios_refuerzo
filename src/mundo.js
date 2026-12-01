// src/mundo.js
// Paso 1: validar los argumentos de la terminal, construir el objeto JSON,
// guardarlo en data/mundo_<id>.json y volver a leerlo.
// Aquí también viven todas las rutas del proyecto (path.join desde __dirname).
const fs = require('node:fs');
const path = require('node:path');
const objectHash = require('object-hash');
const { ErrorAmigable } = require('./config');

// Las rutas se construyen desde la ubicación de este archivo, no desde la
// carpeta donde se ejecuta el comando. Así `npm start` funciona siempre.
const RAIZ = path.join(__dirname, '..');
const DIR_DATOS = path.join(RAIZ, 'data');
const DIR_VERSOS = path.join(RAIZ, 'versos');
const DIR_AUDIOS = path.join(RAIZ, 'audios');

const USO = [
  'Uso:',
  '  npm start -- "<situación>" "<mundo>" <sentimiento1> <sentimiento2> <sentimiento3>',
  '',
  'Ejemplo:',
  '  npm start -- "Una tormenta eléctrica amenaza la ciudad flotante" "Aerópolis, un archipiélago de islas que flotan sobre las nubes" nostalgia miedo esperanza',
].join('\n');

/**
 * Crea la carpeta si no existe. recursive: true evita el error si ya existe
 * y crea también las carpetas intermedias.
 */
function asegurarCarpeta(carpeta) {
  fs.mkdirSync(carpeta, { recursive: true });
}

/** Convierte una ruta absoluta en algo corto y legible: "data/mundo_x.json". */
function rutaRelativa(ruta) {
  return path.relative(RAIZ, ruta).split(path.sep).join('/');
}

const rutaMundo = (id) => path.join(DIR_DATOS, `mundo_${id}.json`);
const rutaVerso = (id) => path.join(DIR_VERSOS, `mundo_${id}.txt`);
const rutaAudio = (id) => path.join(DIR_AUDIOS, `mundo_${id}.wav`);

/**
 * Comprueba que el comando traiga exactamente 5 argumentos, que ninguno esté
 * vacío (ni con solo espacios) y que los 3 sentimientos sean distintos.
 */
function validarArgumentos(args) {
  if (args.length !== 5) {
    throw new ErrorAmigable(
      `Se esperaban 5 argumentos (situación, mundo y 3 sentimientos) y llegaron ${args.length}. ` +
        'Recuerda escribir la situación y el mundo entre comillas, y usar el doble guion de npm.',
      true
    );
  }

  const nombres = ['La situación', 'El mundo', 'El sentimiento 1', 'El sentimiento 2', 'El sentimiento 3'];

  for (let i = 0; i < args.length; i++) {
    if (typeof args[i] !== 'string' || args[i].trim() === '') {
      throw new ErrorAmigable(`${nombres[i]} no puede estar vacío ni tener solo espacios.`, true);
    }
  }

  const sentimientos = [args[2].trim(), args[3].trim(), args[4].trim()];

  for (let i = 0; i < sentimientos.length; i++) {
    for (let j = i + 1; j < sentimientos.length; j++) {
      if (sentimientos[i].toLowerCase() === sentimientos[j].toLowerCase()) {
        throw new ErrorAmigable(
          `Los 3 sentimientos deben ser distintos (sin importar mayúsculas ni minúsculas): ` +
            `"${sentimientos[i]}" está repetido.`,
          true
        );
      }
    }
  }
}

/**
 * Devuelve el objeto del mundo con sus 5 campos.
 *
 * El id son los 8 primeros caracteres del hash de { situacion, mundo, sentimientos }.
 * La fecha NO entra en el hash: si entrara, el id cambiaría en cada ejecución
 * y nunca podríamos reutilizar el verso ni el audio ya generados.
 */
function crearMundo(args) {
  validarArgumentos(args);

  const situacion = args[0].trim();
  const mundo = args[1].trim();
  const sentimientos = [args[2].trim(), args[3].trim(), args[4].trim()];

  const id = objectHash({ situacion, mundo, sentimientos }).slice(0, 8);

  return {
    id,
    situacion,
    mundo,
    sentimientos,
    creadoEn: new Date().toISOString(),
  };
}

/** Escribe el objeto en data/mundo_<id>.json y devuelve la ruta del archivo. */
function guardarMundo(mundo) {
  asegurarCarpeta(DIR_DATOS);
  const ruta = rutaMundo(mundo.id);
  fs.writeFileSync(ruta, `${JSON.stringify(mundo, null, 2)}\n`, 'utf-8');
  return ruta;
}

/**
 * Lee el JSON desde el disco (readFileSync + JSON.parse) y revisa que tenga
 * los campos mínimos. El programa SIEMPRE consulta el archivo guardado.
 */
function leerMundo(ruta) {
  if (!fs.existsSync(ruta)) {
    throw new ErrorAmigable(`No se encontró el archivo ${rutaRelativa(ruta)}.`);
  }

  let datos;
  try {
    datos = JSON.parse(fs.readFileSync(ruta, 'utf-8'));
  } catch {
    throw new ErrorAmigable(`El archivo ${rutaRelativa(ruta)} no contiene un JSON válido.`);
  }

  if (!datos || !datos.id || !datos.situacion || !datos.mundo || !Array.isArray(datos.sentimientos)) {
    throw new ErrorAmigable(`El archivo ${rutaRelativa(ruta)} no tiene los campos esperados (id, situacion, mundo, sentimientos).`);
  }

  return datos;
}

module.exports = {
  USO,
  DIR_DATOS,
  DIR_VERSOS,
  DIR_AUDIOS,
  asegurarCarpeta,
  rutaRelativa,
  rutaMundo,
  rutaVerso,
  rutaAudio,
  validarArgumentos,
  crearMundo,
  guardarMundo,
  leerMundo,
};
