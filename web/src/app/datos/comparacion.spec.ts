import { alcances, lugar } from './comparacion';
import { entidadResumida, segmentoResumido } from './ejemplos';

describe('Comparación', () => {
  it('mide el alcance con nueve de cada diez entidades del segmento', () => {
    const entidades = [1, 2, 3, 4, 5, 6, 7, 8, 9, 60].map((distancia) =>
      entidadResumida(`Una ${distancia}`, { morosidad: 5 + distancia }),
    );
    const ajena = entidadResumida('De otro segmento', { segmento: '2', morosidad: 500 });
    const sinDato = entidadResumida('Sin dato', { morosidad: null });

    const { morosidad } = alcances(segmentoResumido({ morosidad: 5 }), [
      ...entidades,
      ajena,
      sinDato,
    ]);

    expect(morosidad).toBe(9);
  });

  it('sitúa la media en el centro y no se sale de los bordes', () => {
    expect(lugar(5, 5, 10)).toBe(50);
    expect(lugar(10, 5, 10)).toBe(75);
    expect(lugar(80, 5, 10)).toBe(100);
    expect(lugar(-80, 5, 10)).toBe(0);
    expect(lugar(5, 5, 0)).toBe(50);
    expect(lugar(null, 5, 10)).toBeNull();
  });
});
