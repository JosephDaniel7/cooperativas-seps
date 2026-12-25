import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Alcances, lugar } from '../datos/comparacion';
import { dolares, porcentaje } from '../datos/formato';
import { INDICADORES } from '../datos/indicadores';
import { EntidadResumida, SegmentoResumido } from '../datos/modelos';

/** Una cooperativa con sus cinco indicadores a un lado u otro de la media. */
@Component({
  selector: 'app-tarjeta',
  imports: [RouterLink],
  template: `
    <h3>
      <a [routerLink]="['/cooperativa', entidad().id]" translate="no">{{ entidad().nombre }}</a>
    </h3>
    <p>{{ segmento().nombre }} · {{ dolares(entidad().activo) }}</p>
    <table>
      <caption class="solo-lector">
        Indicadores de
        {{
          entidad().nombre
        }}
      </caption>
      <thead class="solo-lector">
        <tr>
          <th scope="col">Indicador</th>
          <th scope="col">Cooperativa</th>
          <th scope="col">Media del segmento</th>
        </tr>
      </thead>
      <tbody>
        @for (fila of filas(); track fila.nombre) {
          <tr>
            <th scope="row">{{ fila.nombre }}</th>
            <td class="cifra">{{ fila.valor }}</td>
            <td class="lugar">
              <span class="solo-lector">{{ fila.media }}</span>
              <span class="pista">
                @if (fila.lugar !== null) {
                  <i class="punto" [style.left.%]="fila.lugar"></i>
                }
              </span>
            </td>
          </tr>
        }
      </tbody>
    </table>
  `,
  styleUrl: './tarjeta.css',
})
export class Tarjeta {
  readonly entidad = input.required<EntidadResumida>();
  readonly segmento = input.required<SegmentoResumido>();
  readonly alcances = input.required<Alcances>();

  protected readonly dolares = dolares;
  protected readonly filas = computed(() =>
    INDICADORES.map(({ id, corto }) => {
      const valor = this.entidad()[id];
      const media = this.segmento()[id];
      return {
        nombre: corto,
        valor: porcentaje(valor),
        media: porcentaje(media),
        lugar: lugar(valor, media, this.alcances()[id]),
      };
    }),
  );
}
