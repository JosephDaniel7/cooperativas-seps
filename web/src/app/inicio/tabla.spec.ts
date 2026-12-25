import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { entidadResumida, segmentoResumido } from '../datos/ejemplos';
import { Tabla } from './tabla';

describe('Tabla', () => {
  let fixture: ComponentFixture<Tabla>;
  let tabla: HTMLElement;

  const nombres = () => [...tabla.querySelectorAll('tbody th')].map((th) => th.textContent.trim());
  const pulsar = async (columna: string) => {
    const boton = [...tabla.querySelectorAll('button')].find((b) =>
      b.textContent.includes(columna),
    );
    boton!.click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(Tabla);
    fixture.componentRef.setInput('segmento', segmentoResumido({ entidades: 3, activo: 60e6 }));
    fixture.componentRef.setInput('entidades', [
      entidadResumida('Ñandú', { activo: 30e6, morosidad: 2 }),
      entidadResumida('Zaruma', { activo: 20e6, morosidad: null }),
      entidadResumida('Nabón', { activo: 10e6, morosidad: 9 }),
    ]);
    await fixture.whenStable();
    tabla = fixture.nativeElement;
  });

  it('empieza por las de mayor activo', () => {
    expect(nombres()).toEqual(['Ñandú', 'Zaruma', 'Nabón']);
    expect(tabla.querySelector('[aria-sort]')!.textContent).toContain('Activo');
  });

  it('ordena por la columna pulsada y deja al final lo que no tiene dato', async () => {
    await pulsar('Morosidad');
    expect(nombres()).toEqual(['Nabón', 'Ñandú', 'Zaruma']);
    await pulsar('Morosidad');
    expect(nombres()).toEqual(['Ñandú', 'Nabón', 'Zaruma']);
    expect(tabla.querySelector('[aria-sort]')!.getAttribute('aria-sort')).toBe('ascending');
  });

  it('ordena los nombres según el alfabeto español', async () => {
    await pulsar('Nombre');
    expect(nombres()).toEqual(['Nabón', 'Ñandú', 'Zaruma']);
  });

  it('muestra siempre la media, con el activo medio por entidad', () => {
    const media = tabla.querySelector('thead .media')!.textContent.replace(/\s+/g, ' ');
    expect(media).toContain('Media del segmento 1 20,0 5,00 %');
  });
});
