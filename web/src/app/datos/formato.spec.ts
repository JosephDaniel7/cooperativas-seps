import { dolares, frenteALaMedia, mes, mesCorto, numero, porcentaje, variacion } from './formato';

describe('Formato', () => {
  it('escribe los números como en Ecuador', () => {
    expect(numero(11362390)).toBe('11.362.390');
    expect(porcentaje(8.469)).toBe('8,47\u00a0%');
    expect(porcentaje(null)).toBe('Sin dato');
    expect(dolares(485403171)).toBe('$485,4\u00a0millones');
    expect(dolares(812345)).toBe('$812\u00a0mil');
  });

  it('escribe las variaciones con su signo, salvo cuando redondean a cero', () => {
    expect(variacion(11.61)).toBe('+11,6\u00a0%');
    expect(variacion(-2.5)).toBe('−2,5\u00a0%');
    expect(variacion(0.04)).toBe('0,0\u00a0%');
    expect(variacion(-0.04)).toBe('0,0\u00a0%');
  });

  it('escribe los meses completos y abreviados', () => {
    expect(mes('2026-11-30')).toBe('noviembre de 2026');
    expect(mesCorto('2025-01')).toBe('ene 2025');
  });

  it('describe la distancia a la media sin valorarla', () => {
    expect(frenteALaMedia(3.09, 6.83)).toBe('3,74 puntos menos que la media');
    expect(frenteALaMedia(9, 8)).toBe('1,00 punto más que la media');
    expect(frenteALaMedia(5, 5)).toBe('Igual que la media');
    expect(frenteALaMedia(null, 5)).toBe('Sin dato');
  });
});
