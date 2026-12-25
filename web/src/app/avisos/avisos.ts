import { Location } from '@angular/common';
import { afterNextRender, Component, DOCUMENT, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Pagina } from '../datos/pagina';

const ESTILOS = `
  :host { display: block; padding-top: clamp(4rem, 10vw, 7.5rem); }
  a, button { display: inline-block; margin-top: 1.75rem; padding: 0.6rem 1.125rem; border: 1px solid var(--texto);
    border-radius: 6px; background: var(--texto); color: var(--fondo); font-size: 0.9375rem; font-weight: 500; text-decoration: none; }
  a:hover, button:hover { opacity: 0.86; }
`;

/**
 * El enrutador guarda el aviso en el historial y volvería a mostrarlo al recargar. Al olvidarlo,
 * se intenta abrir otra vez la página que falló, cuya dirección sigue en la barra.
 */
function olvidarAviso(): void {
  const direccion = inject(Location);
  afterNextRender(() => direccion.replaceState(direccion.path(true)));
}

@Component({
  selector: 'app-no-encontrada',
  imports: [RouterLink],
  host: { class: 'ancho' },
  template: `
    <h1>Esta página no existe</h1>
    <p class="entradilla">
      La dirección puede haber cambiado, o la entidad ya no figura en el último corte de la SEPS.
    </p>
    <a routerLink="/">Buscar una cooperativa</a>
  `,
  styles: ESTILOS,
})
export class NoEncontrada {
  constructor() {
    inject(Pagina).describir('Página no encontrada', 'La dirección no existe.');
    olvidarAviso();
  }
}

@Component({
  selector: 'app-sin-datos',
  host: { class: 'ancho' },
  template: `
    <h1>No se pudieron cargar los datos</h1>
    <p class="entradilla">Comprueba tu conexión y vuelve a intentarlo.</p>
    <button type="button" (click)="recargar()">Volver a intentar</button>
  `,
  styles: ESTILOS,
})
export class SinDatos {
  private readonly ventana = inject(DOCUMENT).defaultView;

  constructor() {
    inject(Pagina).describir('No se pudieron cargar los datos', 'Vuelve a intentarlo.');
    olvidarAviso();
  }

  protected recargar(): void {
    this.ventana?.location.reload();
  }
}
