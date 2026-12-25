export interface Formula {
  nombre: string;
  numerador: string;
  denominador: string;
  nota?: string;
  /** Dónde está definida. */
  fuente: string;
  /** Solo si no es la ficha metodológica. */
  enlace?: string;
  /** Partidas de la fórmula, con el nombre que tienen en la base de datos. */
  partes: { nombre: string; partidas: string[] }[];
}

/** Fórmulas de la «Ficha metodológica de indicadores financieros» de la SEPS, versión 3.0. */
export const FORMULAS: readonly Formula[] = [
  {
    nombre: 'Morosidad',
    numerador: 'Cartera improductiva',
    denominador: 'Cartera bruta',
    nota: 'La cartera improductiva suma los créditos vencidos y los que ya no generan intereses. La bruta es la cartera antes de restar las provisiones.',
    fuente: 'Ficha 5, páginas 25 a 29',
    partes: [
      { nombre: 'Cartera improductiva', partidas: ['cartera_improductiva'] },
      { nombre: 'Cartera bruta', partidas: ['cartera_bruta'] },
    ],
  },
  {
    nombre: 'Cobertura',
    numerador: 'Provisiones de la cartera',
    denominador: 'Cartera improductiva',
    nota: 'Con el 100 %, las provisiones igualan a la cartera improductiva.',
    fuente: 'Ficha 18, páginas 79 a 84',
    partes: [
      { nombre: 'Provisiones', partidas: ['provisiones'] },
      { nombre: 'Cartera improductiva', partidas: ['cartera_improductiva'] },
    ],
  },
  {
    nombre: 'Liquidez',
    numerador: 'Fondos disponibles',
    denominador: 'Depósitos a corto plazo',
    nota: 'Cuentan los depósitos a la vista y los que vencen en 90 días o menos.',
    fuente: 'Ficha 52, páginas 222 a 225',
    partes: [
      { nombre: 'Fondos disponibles', partidas: ['fondos_disponibles'] },
      { nombre: 'Depósitos a corto plazo', partidas: ['depositos_corto_plazo'] },
    ],
  },
  {
    nombre: 'Patrimonio sobre activos',
    numerador: 'Patrimonio + resultados − ingresos extraordinarios',
    denominador: 'Activo',
    nota: 'Desde marzo de 2025 la SEPS lleva los resultados del año en curso a doce meses, y por eso puede haber saltos en ese mes y en enero. En diciembre el resultado ya forma parte del patrimonio. Los valores negativos se publican como 0 %.',
    fuente: 'Ficha 55, páginas 237 a 241',
    partes: [
      { nombre: 'Patrimonio', partidas: ['patrimonio'] },
      { nombre: 'Resultados: ingresos', partidas: ['ingresos'] },
      { nombre: 'Resultados: gastos', partidas: ['gastos'] },
      { nombre: 'Ingresos extraordinarios', partidas: ['otros_ingresos'] },
      { nombre: 'Activo', partidas: ['activo'] },
    ],
  },
  {
    nombre: 'Crecimiento',
    numerador: 'Activo del mes − activo del mismo mes del año anterior',
    denominador: 'Activo del mismo mes del año anterior',
    nota: 'Las fichas de la SEPS no lo definen. Es la variación anual, igual que en su publicación «Actualidad y cifras».',
    fuente: 'Actualidad y cifras, agosto de 2022',
    enlace: 'https://seps.gob.ec/wp-content/uploads/Actualidad-y-Cifras-EPS-reducido-ago2022.pdf',
    partes: [{ nombre: 'Activo', partidas: ['activo'] }],
  },
];
