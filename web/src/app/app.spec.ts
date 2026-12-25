import { Location } from '@angular/common';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { App } from './app';
import { navegacion } from './app.config';
import { entidad, resumen, segmento } from './datos/ejemplos';

describe('Web', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<App>;

  const titulo = () => fixture.nativeElement.querySelector('h1')?.textContent;
  const pedir = (archivo: string) =>
    vi.waitFor(() => http.expectOne(`datos/${archivo}.json`), { interval: 5 });

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [navegacion, provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(App);
    http.expectOne('datos/corte.json').flush({ corte: '2026-02-28' });
    await fixture.whenStable();
  });

  it('muestra en todas las páginas la fuente, el corte y que no es oficial', () => {
    const pie = fixture.nativeElement.querySelector('footer').textContent;
    expect(pie).toContain('Superintendencia de Economía Popular y Solidaria (SEPS)');
    expect(pie).toContain('(SEPS), datos a febrero de 2026.');
    expect(pie).toContain('no es un sitio oficial');
  });

  it('abre en el segmento que indica la dirección', async () => {
    const llegada = TestBed.inject(Router).navigateByUrl('/?segmento=m');
    (await pedir('resumen')).flush(resumen);
    await llegada;
    await fixture.whenStable();

    const pagina: HTMLElement = fixture.nativeElement;
    expect(pagina.querySelector('.entradilla')!.textContent).toContain(
      'la SEPS a febrero de 2026.',
    );
    expect(pagina.querySelector('[aria-current=true]')!.textContent).toContain('Mutualistas');
    expect(pagina.querySelector('app-tabla tbody')!.textContent).toContain('Mutualista Sur');
    expect(pagina.querySelectorAll('app-tarjeta')).toHaveLength(1);
  });

  it('abre la ficha de una cooperativa', async () => {
    const llegada = TestBed.inject(Router).navigateByUrl('/cooperativa/la-nueva');
    (await pedir('entidades/la-nueva')).flush(entidad);
    (await pedir('segmentos/1')).flush(segmento);
    await llegada;
    await fixture.whenStable();

    expect(titulo()).toBe('La Nueva');
    expect(document.title).toBe('La Nueva | Cooperativas en cifras');
  });

  it.each([
    [404, 'Esta página no existe'],
    [500, 'No se pudieron cargar los datos'],
  ])('ante un error %i avisa y conserva la dirección', async (status, aviso) => {
    const llegada = TestBed.inject(Router).navigateByUrl('/cooperativa/la-nueva');
    (await pedir('entidades/la-nueva')).flush('', { status, statusText: 'Error' });
    await llegada;
    await fixture.whenStable();

    expect(titulo()).toBe(aviso);
    expect(TestBed.inject(Location).path()).toBe('/cooperativa/la-nueva');
  });
});
