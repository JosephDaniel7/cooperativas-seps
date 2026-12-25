import { Component, computed, input, signal } from '@angular/core';
import { mes, porcentaje } from '../datos/formato';
import { Serie } from '../datos/modelos';

/** Los mismos valores del gráfico en una tabla, que solo se crea al abrirla. */
@Component({
  selector: 'app-meses',
  template: `
    <details (toggle)="abierta.set($any($event.target).open)">
      <summary>Ver los datos</summary>
      @if (abierta()) {
        <div role="region" tabindex="0" [attr.aria-label]="nombre() + ', mes a mes'">
          <table>
            <thead>
              <tr>
                <th scope="col">Mes</th>
                <th scope="col" class="cifra">Cooperativa</th>
                <th scope="col" class="cifra">{{ segmento() }}</th>
              </tr>
            </thead>
            <tbody>
              @for (fila of filas(); track fila.mes) {
                <tr>
                  <th scope="row">{{ fila.mes }}</th>
                  <td class="cifra">{{ fila.propia }}</td>
                  <td class="cifra">{{ fila.media }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </details>
  `,
  styles: `
    :host {
      display: block;
      margin-top: 0.75rem;
      font-size: 0.9375rem;
    }
    summary {
      width: fit-content;
      padding-block: 0.35rem;
      color: var(--tenue);
    }
    summary:hover {
      color: var(--texto);
    }
    div {
      max-height: 21rem;
      margin-top: 0.5rem;
      overflow: auto;
      border: 1px solid var(--linea);
      border-radius: var(--radio);
    }
    th,
    td {
      padding: 0.45rem 1rem;
      border-top: 1px solid var(--linea);
    }
    thead th {
      position: sticky;
      top: 0;
      border-top: 0;
      background: var(--fondo);
      box-shadow: 0 1px var(--linea);
      color: var(--tenue);
    }
    tbody tr:first-child > * {
      border-top: 0;
    }
    tbody th::first-letter {
      text-transform: uppercase;
    }
  `,
})
export class Meses {
  readonly nombre = input.required<string>();
  readonly segmento = input.required<string>();
  readonly meses = input.required<string[]>();
  readonly propia = input.required<Serie>();
  readonly media = input.required<Serie>();

  protected readonly abierta = signal(false);
  /** Del mes más reciente al más antiguo. */
  protected readonly filas = computed(() =>
    this.meses()
      .map((fecha, i) => ({
        mes: mes(fecha),
        propia: porcentaje(this.propia()[i]),
        media: porcentaje(this.media()[i]),
      }))
      .reverse(),
  );
}
