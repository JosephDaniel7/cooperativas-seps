import { Entidad, EntidadResumida, Resumen, Segmento, SegmentoResumido } from './modelos';

/** Datos inventados, solo para las pruebas. */
const valores = {
  activo: 10_000_000,
  morosidad: 5,
  cobertura: 100,
  liquidez: 30,
  capital: 12,
  crecimiento: 4,
};

export function segmentoResumido(cambios: Partial<SegmentoResumido> = {}): SegmentoResumido {
  return { id: '1', nombre: 'Segmento 1', entidades: 2, ...valores, ...cambios };
}

export function entidadResumida(
  nombre: string,
  cambios: Partial<EntidadResumida> = {},
): EntidadResumida {
  const id = nombre.toLowerCase().replaceAll(' ', '-');
  return { id, nombre, segmento: '1', ...valores, ...cambios };
}

export const resumen: Resumen = {
  destacadas: ['la-nueva'],
  segmentos: [segmentoResumido(), segmentoResumido({ id: 'M', nombre: 'Mutualistas' })],
  entidades: [
    entidadResumida('La Nueva'),
    entidadResumida('Los Andes', { activo: 90_000_000 }),
    entidadResumida('Mutualista Sur', { segmento: 'M' }),
  ],
};

export const segmento: Segmento = {
  id: '1',
  nombre: 'Segmento 1',
  entidades: 2,
  meses: ['2025-12', '2026-01', '2026-02'],
  series: {
    morosidad: [6, 6, 5],
    cobertura: [100, 100, 100],
    liquidez: [30, 30, 30],
    capital: [12, 12, 12],
    crecimiento: [4, 4, 4],
  },
};

export const entidad: Entidad = {
  id: 'la-nueva',
  nombre: 'La Nueva',
  razonSocial: 'COOPERATIVA DE AHORRO Y CREDITO LA NUEVA LTDA',
  ruc: '1100000000001',
  segmento: '1',
  cambios: [{ fecha: '2026-01', de: '2', a: '1' }],
  balance: {
    activo: { saldo: 10_000_000, variacion: 4 },
    cartera: { saldo: 7_000_000, variacion: -2.5 },
    depositos: { saldo: 800_000, variacion: null },
    patrimonio: { saldo: 1_200_000, variacion: 0 },
  },
  series: {
    morosidad: [null, 4, 6],
    cobertura: [null, 90, 100],
    liquidez: [null, 30, 31],
    capital: [null, 12, 11],
    crecimiento: [null, null, 4],
  },
};
