// pruebas/mock-servidor.js
// Servidor local de pruebas: imita las APIs de texto y de voz para comprobar
// el programa completo SIN gastar cuota gratuita y SIN necesidad de claves.
// Uso:  npm run mock        (deja el servidor escuchando en el puerto 8787)
//
// Con estas variables en .env se prueba todo:
//   TEXTO_URL=http://localhost:8787/texto
//   VOZ_URL=http://localhost:8787/audio
// Este archivo es solo para pruebas: el programa no lo usa.
const http = require('node:http');

const PUERTO = Number(process.env.MOCK_PUERTO || 8787);

/** Construye un WAV de 1 segundo de silencio (mono, 8 kHz, 16 bits). */
function wavDeSilencio() {
  const muestrasPorSegundo = 8000;
  const bytesDeAudio = muestrasPorSegundo * 2; // 16 bits = 2 bytes por muestra
  const buffer = Buffer.alloc(44 + bytesDeAudio);

  buffer.write('RIFF', 0, 'ascii');
  buffer.writeUInt32LE(36 + bytesDeAudio, 4);
  buffer.write('WAVE', 8, 'ascii');
  buffer.write('fmt ', 12, 'ascii');
  buffer.writeUInt32LE(16, 16); // tamaño del bloque fmt
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(muestrasPorSegundo, 24);
  buffer.writeUInt32LE(muestrasPorSegundo * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36, 'ascii');
  buffer.writeUInt32LE(bytesDeAudio, 40);

  return buffer;
}

const VERSO_MOCK = [
  'Bajo el trueno, Aerópolis suspira;',
  'la nostalgia llueve entre las nubes',
  'y el miedo es un relámpago que dobla',
  'la esperanza de oro en cada isla.',
].join('\n');

function leerCuerpo(peticion) {
  return new Promise((resolver) => {
    let datos = '';
    peticion.on('data', (trozo) => (datos += trozo));
    peticion.on('end', () => {
      try {
        resolver(datos ? JSON.parse(datos) : {});
      } catch {
        resolver({});
      }
    });
  });
}

const servidor = http.createServer(async (peticion, respuesta) => {
  const url = new URL(peticion.url, `http://localhost:${PUERTO}`);
  const cuerpo = await leerCuerpo(peticion);

  // Endpoint de texto, con el mismo formato que OpenAI.
  if (url.pathname === '/texto' && peticion.method === 'POST') {
    if (url.searchParams.get('estado')) {
      respuesta.writeHead(Number(url.searchParams.get('estado')), { 'Content-Type': 'application/json' });
      respuesta.end(JSON.stringify({ error: { message: 'Error simulado para las pruebas' } }));
      return;
    }

    if (!Array.isArray(cuerpo.messages) || cuerpo.messages.length === 0) {
      respuesta.writeHead(400, { 'Content-Type': 'application/json' });
      respuesta.end(JSON.stringify({ error: { message: 'Faltan los mensajes' } }));
      return;
    }

    // Con ?largo=1 devuelve un verso de más de 200 caracteres para probar el recorte.
    let contenido = VERSO_MOCK;
    if (url.searchParams.get('largo')) {
      contenido = Array.from({ length: 12 }, (_, i) => `verso largo numero ${i + 1} que ocupa bastante espacio`).join('\n');
    }

    respuesta.writeHead(200, { 'Content-Type': 'application/json' });
    respuesta.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: contenido } }] }));
    return;
  }

  // Endpoint de voz: devuelve los bytes de un WAV.
  if (url.pathname === '/audio' && peticion.method === 'POST') {
    if (url.searchParams.get('estado')) {
      respuesta.writeHead(Number(url.searchParams.get('estado')), { 'Content-Type': 'application/json' });
      respuesta.end(JSON.stringify({ error: { message: 'Error simulado para las pruebas' } }));
      return;
    }

    if (!cuerpo.input && !cuerpo.text) {
      respuesta.writeHead(400, { 'Content-Type': 'application/json' });
      respuesta.end(JSON.stringify({ error: { message: 'Falta el texto a leer' } }));
      return;
    }

    const wav = wavDeSilencio();
    respuesta.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Length': wav.length });
    respuesta.end(wav);
    return;
  }

  // Endpoint de voz que responde JSON con el audio en base64 (caso Cloudflare).
  if (url.pathname === '/audio-base64' && peticion.method === 'POST') {
    respuesta.writeHead(200, { 'Content-Type': 'application/json' });
    respuesta.end(JSON.stringify({ success: true, result: { audio: wavDeSilencio().toString('base64') } }));
    return;
  }

  // Endpoint de texto que no responde (para probar el timeout del cliente).
  if (url.pathname === '/texto-lento') {
    setTimeout(() => {
      respuesta.writeHead(200, { 'Content-Type': 'application/json' });
      respuesta.end(JSON.stringify({ choices: [{ message: { content: 'tarde' } }] }));
    }, 5000);
    return;
  }

  respuesta.writeHead(404, { 'Content-Type': 'application/json' });
  respuesta.end(JSON.stringify({ error: { message: 'Ruta no encontrada' } }));
});

servidor.listen(PUERTO, () => {
  console.log(`Mock escuchando en http://localhost:${PUERTO}`);
  console.log(`  texto      -> POST /texto`);
  console.log(`  voz (wav)  -> POST /audio`);
  console.log(`  voz base64 -> POST /audio-base64`);
});
