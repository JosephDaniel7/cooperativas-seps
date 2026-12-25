import { crearEscala, posicion, trazo } from './escala';

describe('Escala del gráfico', () => {
  it('usa marcas redondas que abarcan todos los valores', () => {
    expect(crearEscala([3.1, 8.9, null]).marcas).toEqual([2, 4, 6, 8, 10]);
    expect(crearEscala([18, 212.66]).marcas).toEqual([0, 100, 200, 300]);
    expect(crearEscala([-26, 145]).marcas).toEqual([-100, 0, 100, 200]);
  });

  it('coloca arriba el valor más alto y abajo el más bajo', () => {
    const { altura } = crearEscala([3.1, 8.9]);
    expect(altura(10)).toBe(0);
    expect(altura(2)).toBe(100);
    expect(altura(6)).toBe(50);
  });

  it('no exagera una variación mínima', () => {
    expect(crearEscala([5, 5.01]).marcas).toEqual([4, 5, 6, 7]);
    expect(crearEscala([0, 0.1]).marcas).toEqual([0, 1, 2]);
  });

  it('admite una serie sin datos', () => {
    expect(crearEscala([null]).marcas).toEqual([0, 1, 2]);
  });

  it('corta la línea en los meses sin dato', () => {
    const altura = (valor: number) => valor;
    expect(trazo([1, 2, null, 4, 5], altura)).toBe('M0 1L25 2M75 4L100 5');
  });

  it('reparte los meses de lado a lado', () => {
    expect([0, 1, 2].map((i) => posicion(i, 3))).toEqual([0, 50, 100]);
    expect(posicion(0, 1)).toBe(100);
  });
});
