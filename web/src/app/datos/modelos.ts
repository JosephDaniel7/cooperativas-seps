/** Forma de los archivos de `public/datos`, que escribe el proceso de carga. */

export type Indicador = 'morosidad' | 'cobertura' | 'liquidez' | 'capital' | 'crecimiento';

export type IdSegmento = '1' | '2' | '3' | 'M';

/** Activo en dólares e indicadores en porcentaje. */
export type Valores = { activo: number } & Record<Indicador, number | null>;

/** Un valor por mes; nulo cuando la entidad no reportó. */
export type Serie = (number | null)[];

export type EntidadResumida = Valores & {
  id: string;
  nombre: string;
  segmento: IdSegmento;
};

export type SegmentoResumido = Valores & {
  id: IdSegmento;
  nombre: string;
  entidades: number;
};

export interface Resumen {
  destacadas: string[];
  segmentos: SegmentoResumido[];
  entidades: EntidadResumida[];
}

export interface Segmento {
  id: IdSegmento;
  nombre: string;
  entidades: number;
  /** Meses de las series, como «2026-11». */
  meses: string[];
  series: Record<Indicador, Serie>;
}

export interface Saldo {
  saldo: number;
  variacion: number | null;
}

export type Partida = 'activo' | 'cartera' | 'depositos' | 'patrimonio';

export interface Entidad {
  id: string;
  nombre: string;
  razonSocial: string;
  ruc: string;
  segmento: IdSegmento;
  cambios: { fecha: string; de: IdSegmento; a: IdSegmento }[];
  balance: Record<Partida, Saldo>;
  series: Record<Indicador, Serie>;
}

export interface Cuenta {
  cuenta: string;
  signo: 1 | -1;
}

/** Valor calculado aquí y valor del boletín oficial. */
export type Par = [calculado: number, oficial: number];

export interface Metodo {
  partidas: Record<string, Cuenta[]>;
  carga: { filas: number; desde: number; hasta: number };
  contraste: {
    corte: string;
    entidades: number;
    segmentos: number;
    comparados: number;
    coinciden: number;
    destacadas: {
      nombre: string;
      activo: Par;
      morosidad: Par;
      cobertura: Par;
      liquidez: Par;
      patrimonio_activo: Par;
    }[];
  };
}
