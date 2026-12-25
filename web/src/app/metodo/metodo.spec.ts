import { TestBed } from '@angular/core/testing';
import { Metodo } from '../datos/modelos';
import { FORMULAS } from './formulas';
import { PaginaMetodo } from './metodo';

const nombres = new Set(FORMULAS.flatMap(({ partes }) => partes.flatMap((p) => p.partidas)));
const METODO: Metodo = {
  partidas: {
    ...Object.fromEntries([...nombres].map((nombre) => [nombre, [{ cuenta: '9', signo: 1 }]])),
    cartera_bruta: [
      { cuenta: '14', signo: 1 },
      { cuenta: '1499', signo: -1 },
    ],
    cartera_improductiva: [
      { cuenta: '1425', signo: 1 },
      { cuenta: '1426', signo: 1 },
    ],
  },
  carga: { filas: 1234567, desde: 2023, hasta: 2026 },
  contraste: {
    corte: '2026-11-30',
    entidades: 2,
    segmentos: 1,
    comparados: 21,
    coinciden: 21,
    destacadas: [
      {
        nombre: 'La Nueva',
        activo: [1000.5, 1000.5],
        morosidad: [5.12345, 5.12345],
        cobertura: [100, 100],
        liquidez: [30, 30],
        patrimonio_activo: [12, 12],
      },
    ],
  },
};

describe('Página de método', () => {
  it('explica cada fórmula con sus cuentas y enseña la comparación con el boletín', async () => {
    const fixture = TestBed.createComponent(PaginaMetodo);
    fixture.componentRef.setInput('metodo', METODO);
    await fixture.whenStable();
    const pagina: HTMLElement = fixture.nativeElement;
    const textos = (selector: string) =>
      [...pagina.querySelectorAll(selector)].map((e) => e.textContent.replace(/\s+/g, ' ').trim());

    expect(textos('article h3')).toEqual([
      'Morosidad',
      'Cobertura',
      'Liquidez',
      'Patrimonio sobre activos',
      'Crecimiento',
    ]);
    expect(textos('article:first-of-type dd')).toEqual(['1425 + 1426', '14 − 1499']);
    expect(pagina.textContent).toContain('coinciden 21 de 21 valores');
    expect(textos('.tabla tbody tr')).toEqual([
      'La NuevaEsta web$1.000,505,1235 %100,0000 %30,0000 %12,0000 %',
      'Boletín$1.000,505,1235 %100,0000 %30,0000 %12,0000 %',
    ]);
  });
});
