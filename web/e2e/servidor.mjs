// Sirve la web ya compilada como lo hace GitHub Pages: bajo una carpeta, sin la extensión
// .html en las direcciones y con 404.html para lo que no existe.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const RAIZ = join(import.meta.dirname, '../dist/cooperativas-seps/browser');
const CARPETA = '/cooperativas-seps/';
const PUERTO = Number(process.env.PUERTO ?? 4300);
const TIPOS = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

const leer = (ruta) => readFile(join(RAIZ, normalize(ruta))).catch(() => null);

createServer(async (peticion, respuesta) => {
  const { pathname } = new URL(peticion.url, 'http://localhost');
  if (!pathname.startsWith(CARPETA)) {
    respuesta.writeHead(302, { location: CARPETA }).end();
    return;
  }
  const pedido = decodeURIComponent(pathname.slice(CARPETA.length)) || 'index.html';
  const ruta = extname(pedido) ? pedido : `${pedido}.html`;
  const archivo = await leer(ruta);
  respuesta
    .writeHead(archivo ? 200 : 404, { 'content-type': TIPOS[archivo ? extname(ruta) : '.html'] })
    .end(archivo ?? (await leer('404.html')));
}).listen(PUERTO, () => console.log(`http://localhost:${PUERTO}${CARPETA}`));
