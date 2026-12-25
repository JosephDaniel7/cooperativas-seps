import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { entidad, segmento } from '../datos/ejemplos';
import { Cooperativa } from './cooperativa';

describe('Ficha de una cooperativa', () => {
  let fixture: ComponentFixture<Cooperativa>;
  let ficha: HTMLElement;

  const textos = (selector: string) =>
    [...ficha.querySelectorAll(selector)].map((e) => e.textContent.replace(/\s+/g, ' ').trim());

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(Cooperativa);
    fixture.componentRef.setInput('ficha', { entidad, segmento });
    await fixture.whenStable();
    ficha = fixture.nativeElement;
  });

  it('empieza por el último corte', () => {
    expect(ficha.querySelector('.entradilla')!.textContent).toBe('Segmento 1 · febrero de 2026');
    expect(textos('.balance dd')).toEqual([
      ...['$10,0 millones', '+4,0 % en un año'],
      ...['$7,0 millones', '−2,5 % en un año'],
      ...['$800 mil', ''],
      ...['$1,2 millones', '0,0 % en un año'],
    ]);
    expect(textos('.distancia')[0]).toBe('1,00 punto más que la media en febrero de 2026');
  });

  it('mueve a la vez los cinco indicadores al cambiar de mes', async () => {
    const mes = ficha.querySelector<HTMLInputElement>('input[type=range]')!;
    mes.value = '1';
    mes.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(textos('.distancia')).toEqual([
      '2,00 puntos menos que la media en enero de 2026',
      '10,00 puntos menos que la media en enero de 2026',
      'Igual que la media en enero de 2026',
      'Igual que la media en enero de 2026',
      'Sin dato en enero de 2026',
    ]);
    expect(mes.getAttribute('aria-valuetext')).toBe(
      'enero de 2026: 4,00\u00a0%; media, 6,00\u00a0%',
    );
  });

  it('cuenta los cambios de segmento', () => {
    expect(textos('.guion')[0]).toContain('Esta pasó del segmento 2 al 1 en enero de 2026');
  });

  it('ofrece los mismos datos en una tabla, del mes más reciente al más antiguo', async () => {
    const detalle = ficha.querySelector('details')!;
    expect(detalle.querySelector('table')).toBeNull();
    detalle.open = true;
    detalle.dispatchEvent(new Event('toggle'));
    await fixture.whenStable();

    expect(textos('app-meses tbody tr')).toEqual([
      'febrero de 20266,00 %5,00 %',
      'enero de 20264,00 %6,00 %',
      'diciembre de 2025Sin dato6,00 %',
    ]);
  });
});
