// src/index.js
// Orquesta los tres pasos del programa y presenta los mensajes al usuario.
const fs = require('node:fs');

const { ErrorAmigable } = require('./config');
const {
  USO,
  asegurarCarpeta,
  rutaRelativa,
  crearMundo,
  guardarMundo,
  leerMundo,
  rutaVerso,
  rutaAudio,
  DIR_VERSOS,
  DIR_AUDIOS,
} = require('./mundo');
const { escribirVerso } = require('./verso');
const { generarVoz } = require('./voz');

/** Indica en qué paso ocurrió un fallo, para explicar qué archivos se conservan. */
let pasoActual = 1;

async function main() {
  // Paso 1 · validar los argumentos y guardar el objeto JSON ----------------
  const mundo = crearMundo(process.argv.slice(2));
  const rutaJson = guardarMundo(mundo);
  console.log(`Paso 1: mundo guardado en ${rutaRelativa(rutaJson)}`);

  // A partir de aquí se consulta el archivo, no el objeto en memoria.
  const mundoGuardado = leerMundo(rutaJson);

  // Paso 2 · pedir el verso al modelo de texto -------------------------------
  pasoActual = 2;
  const archivoVerso = rutaVerso(mundoGuardado.id);
  let verso;

  if (fs.existsSync(archivoVerso)) {
    // La cuota es limitada: si el verso ya existe, no se vuelve a llamar a la API.
    verso = fs.readFileSync(archivoVerso, 'utf-8').trim();
    console.log('Paso 2: el verso ya existía, no se llamó al modelo de texto.');
  } else {
    verso = await escribirVerso(mundoGuardado);
    asegurarCarpeta(DIR_VERSOS);
    fs.writeFileSync(archivoVerso, `${verso}\n`, 'utf-8');
    console.log(`Paso 2: verso guardado en ${rutaRelativa(archivoVerso)}`);
  }

  // Paso 3 · generar el audio a partir del verso guardado --------------------
  pasoActual = 3;
  const archivoAudio = rutaAudio(mundoGuardado.id);

  if (fs.existsSync(archivoAudio)) {
    console.log('Paso 3: el audio ya existía, no se llamó al modelo de voz.');
  } else {
    // El verso se envía leyéndolo del .txt recién guardado.
    const versoDelArchivo = fs.readFileSync(archivoVerso, 'utf-8').trim();
    const bytes = await generarVoz(versoDelArchivo);

    asegurarCarpeta(DIR_AUDIOS);
    // Los bytes se guardan tal cual, SIN 'utf-8': son audio binario.
    fs.writeFileSync(archivoAudio, bytes);

    const kb = (bytes.length / 1024).toFixed(1);
    console.log(`Paso 3: audio guardado en ${rutaRelativa(archivoAudio)} (${kb} KB)`);
  }

  console.log('Listo. Escucha la carpeta audios/');
}

main().catch((error) => {
  console.error('');

  if (error instanceof ErrorAmigable) {
    console.error(`Error: ${error.message}`);
    if (error.esDeUso) console.error(`\n${USO}`);
  } else {
    // Nunca se muestra la pila técnica completa ni las claves.
    console.error(`Error inesperado: ${error.message}`);
  }

  if (pasoActual > 1) {
    console.error('\nLos archivos de los pasos anteriores se conservan.');
    console.error('Corrige el problema y ejecuta el mismo comando: el programa continúa donde quedó.');
  } else {
    console.error('\nNo se guardó nada. Revisa el comando y vuelve a intentarlo.');
  }

  process.exitCode = 1;
});
