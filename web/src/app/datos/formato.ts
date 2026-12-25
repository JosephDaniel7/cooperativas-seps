const SIN_DATO = 'Sin dato';

const conDecimales = (cuantos: number) =>
  new Intl.NumberFormat('es-EC', {
    minimumFractionDigits: cuantos,
    maximumFractionDigits: cuantos,
  });
const ENTERO = conDecimales(0);
const UNO = conDecimales(1);
const DOS = conDecimales(2);
const MES = new Intl.DateTimeFormat('es-EC', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Con el signo menos tipográfico, y sin signo cuando el redondeo da cero. */
function escribir(formato: Intl.NumberFormat, valor: number): string {
  const texto = formato.format(valor);
  return /[1-9]/.test(texto) ? texto.replace('-', '−') : texto.replace('-', '');
}

/** «11.362.390» */
export function numero(valor: number): string {
  return escribir(ENTERO, valor);
}

/** «8,47 %» */
export function porcentaje(valor: number | null): string {
  return valor === null ? SIN_DATO : `${escribir(DOS, valor)}\u00a0%`;
}

/** «+11,6 %», para las variaciones. */
export function variacion(valor: number): string {
  const texto = escribir(UNO, valor);
  const signo = valor > 0 && /[1-9]/.test(texto) ? '+' : '';
  return `${signo}${texto}\u00a0%`;
}

/** Solo la cifra en millones, para columnas que ya dicen la unidad. */
export function millones(valor: number): string {
  return escribir(UNO, valor / 1e6);
}

/** «$485,4 millones», o en miles cuando no llega al millón. */
export function dolares(valor: number): string {
  return Math.abs(valor) >= 1e6
    ? `$${millones(valor)}\u00a0millones`
    : `$${escribir(ENTERO, valor / 1e3)}\u00a0mil`;
}

/** «noviembre de 2026» a partir de «2026-11» o «2026-11-30». */
export function mes(fecha: string): string {
  return MES.format(new Date(fecha));
}

/** «nov 2026» */
export function mesCorto(fecha: string): string {
  return mes(fecha).replace(/^(\p{L}{3}).* /u, '$1 ');
}

/** Distancia a la media en puntos porcentuales, sin valorarla. */
export function frenteALaMedia(valor: number | null, media: number | null): string {
  if (valor === null || media === null) return SIN_DATO;
  const distancia = DOS.format(Math.abs(valor - media));
  if (distancia === '0,00') return 'Igual que la media';
  const unidad = distancia === '1,00' ? 'punto' : 'puntos';
  return `${distancia} ${unidad} ${valor > media ? 'más' : 'menos'} que la media`;
}
