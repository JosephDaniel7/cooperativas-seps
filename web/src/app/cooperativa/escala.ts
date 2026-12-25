import { Serie } from '../datos/modelos';

/** En puntos. Con menos amplitud, una variación mínima parecería un gran salto. */
const AMPLITUD_MINIMA = 2;

export interface Escala {
  marcas: number[];
  /** Altura de un valor en el gráfico: 0 arriba y 100 abajo. */
  altura: (valor: number) => number;
}

/** Escala que abarca todos los valores, con marcas en números enteros y redondos. */
export function crearEscala(valores: Serie): Escala {
  const conocidos = valores.filter((valor) => valor !== null);
  let minimo = Math.min(...conocidos);
  let maximo = Math.max(...conocidos);
  if (!conocidos.length) [minimo, maximo] = [0, 1];
  const falta = AMPLITUD_MINIMA - (maximo - minimo);
  if (falta > 0) {
    // Se amplía por los dos lados, sin inventar valores negativos.
    const debajo = minimo >= 0 ? Math.min(minimo, falta / 2) : falta / 2;
    minimo -= debajo;
    maximo += falta - debajo;
  }

  const bruto = (maximo - minimo) / 3;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 5, 10].map((n) => n * potencia).find((n) => n >= bruto * 0.999) ?? bruto;
  const primera = Math.floor(minimo / paso);
  const ultima = Math.ceil(maximo / paso);
  const marcas = Array.from({ length: ultima - primera + 1 }, (_, i) => (primera + i) * paso);

  const [desde, hasta] = [primera * paso, ultima * paso];
  return { marcas, altura: (valor) => 100 - ((valor - desde) / (hasta - desde)) * 100 };
}

/** Posición horizontal del mes `indice`: 0 el primero y 100 el último. */
export function posicion(indice: number, meses: number): number {
  return meses > 1 ? (indice / (meses - 1)) * 100 : 100;
}

/** Línea en formato SVG, que se corta en los meses sin dato. */
export function trazo(serie: Serie, altura: Escala['altura']): string {
  return serie
    .map((valor, i) => {
      if (valor === null) return '';
      const orden = i > 0 && serie[i - 1] !== null ? 'L' : 'M';
      return `${orden}${redondear(posicion(i, serie.length))} ${redondear(altura(valor))}`;
    })
    .join('');
}

const redondear = (valor: number) => Math.round(valor * 100) / 100;
