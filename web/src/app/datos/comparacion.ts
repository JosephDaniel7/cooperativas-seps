import { INDICADORES } from './indicadores';
import { EntidadResumida, IdSegmento, Indicador, SegmentoResumido } from './modelos';

export type Alcances = Record<Indicador, number>;

/**
 * Cuánto se alejan de la media las entidades de un segmento en cada indicador: nueve de cada
 * diez quedan dentro del alcance. Sirve para dibujar indicadores distintos a una misma escala.
 */
export function alcances(
  segmento: SegmentoResumido,
  entidades: readonly EntidadResumida[],
): Alcances {
  const propias = entidades.filter((entidad) => entidad.segmento === segmento.id);
  const deIndicador = (id: Indicador) => {
    const media = segmento[id];
    const distancias = propias
      .flatMap((entidad) => {
        const valor = entidad[id];
        return valor === null || media === null ? [] : [Math.abs(valor - media)];
      })
      .sort((a, b) => a - b);
    return distancias.at(Math.ceil(distancias.length * 0.9) - 1) ?? 0;
  };
  return Object.fromEntries(INDICADORES.map(({ id }) => [id, deIndicador(id)])) as Alcances;
}

/** Lugar entre 0 y 100, con la media en el centro. Lo que pasa del alcance queda en el borde. */
export function lugar(valor: number | null, media: number | null, alcance: number): number | null {
  if (valor === null || media === null) return null;
  if (!alcance) return 50;
  return 50 + 50 * Math.max(-1, Math.min(1, (valor - media) / alcance));
}

/** «Media del segmento 1» o «Media de las mutualistas». */
export function nombreDeMedia(segmento: IdSegmento): string {
  return `Media ${segmento === 'M' ? 'de las mutualistas' : `del segmento ${segmento}`}`;
}
