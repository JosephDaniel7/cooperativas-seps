import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { entidadResumida } from '../datos/ejemplos';
import { Buscador } from './buscador';

describe('Buscador', () => {
  let fixture: ComponentFixture<Buscador>;
  let campo: HTMLInputElement;

  const opciones = () =>
    [...fixture.nativeElement.querySelectorAll('[role=option]')] as HTMLElement[];
  const elegida = () =>
    opciones().find((opcion) => opcion.getAttribute('aria-selected') === 'true');
  const escribir = async (texto: string) => {
    campo.value = texto;
    campo.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const pulsar = async (key: string) => {
    campo.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    fixture = TestBed.createComponent(Buscador);
    fixture.componentRef.setInput(
      'entidades',
      ['San José', 'San Francisco', 'Loja'].map((nombre) => entidadResumida(nombre)),
    );
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    campo = fixture.nativeElement.querySelector('input');
    campo.focus();
  });
  afterEach(() => fixture.nativeElement.remove());

  it('sugiere al escribir y anuncia cuántas hay', async () => {
    await escribir('san');
    expect(opciones().map((opcion) => opcion.firstChild!.textContent)).toEqual([
      'San José',
      'San Francisco',
    ]);
    expect(campo.getAttribute('aria-expanded')).toBe('true');
    expect(fixture.nativeElement.querySelector('[role=status]').textContent).toBe('2 resultados');
  });

  it('se recorre con las flechas y abre la ficha con Intro', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await escribir('san');
    await pulsar('ArrowDown');
    expect(elegida()!.textContent).toContain('San Francisco');
    expect(campo.getAttribute('aria-activedescendant')).toBe(elegida()!.id);
    await pulsar('ArrowDown');
    expect(elegida()!.textContent).toContain('San José');

    await pulsar('Enter');
    expect(navegar).toHaveBeenCalledWith(['/cooperativa', 'san-josé']);
    expect(campo.getAttribute('aria-expanded')).toBe('false');
  });

  it('se cierra con Escape y conserva el texto', async () => {
    await escribir('san');
    await pulsar('Escape');
    expect(campo.getAttribute('aria-expanded')).toBe('false');
    expect(campo.value).toBe('san');
  });

  it('explica por qué puede no haber resultados', async () => {
    await escribir('banco');
    expect(opciones()).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('No hay ninguna entidad con ese nombre');
  });
});
