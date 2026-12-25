import { Indicador } from './modelos';

export interface FichaIndicador {
  id: Indicador;
  nombre: string;
  /** Nombre para tarjetas y columnas. */
  corto: string;
  explicacion: string;
}

export const INDICADORES: readonly FichaIndicador[] = [
  {
    id: 'morosidad',
    nombre: 'Morosidad',
    corto: 'Morosidad',
    explicacion: 'Parte de los créditos que está vencida o ya no genera intereses.',
  },
  {
    id: 'cobertura',
    nombre: 'Cobertura',
    corto: 'Cobertura',
    explicacion: 'Provisiones guardadas frente a los créditos en mora.',
  },
  {
    id: 'liquidez',
    nombre: 'Liquidez',
    corto: 'Liquidez',
    explicacion: 'Fondos disponibles frente a los depósitos a corto plazo.',
  },
  {
    id: 'capital',
    nombre: 'Patrimonio sobre activos',
    corto: 'Patrimonio',
    explicacion: 'Parte del activo que se financia con patrimonio y resultados.',
  },
  {
    id: 'crecimiento',
    nombre: 'Crecimiento',
    corto: 'Crecimiento',
    explicacion: 'Variación del activo en los últimos doce meses.',
  },
];
