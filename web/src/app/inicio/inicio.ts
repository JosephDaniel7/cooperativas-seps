import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Alcances, alcances } from '../datos/comparacion';
import { Datos } from '../datos/datos';
import { IdSegmento, Resumen } from '../datos/modelos';
import { Pagina } from '../datos/pagina';
import { Buscador } from '../comun/buscador';
import { Tabla } from './tabla';
import { Tarjeta } from './tarjeta';

@Component({
  selector: 'app-inicio',
  imports: [Buscador, RouterLink, Tabla, Tarjeta],
  templateUrl: './inicio.html',
  styleUrl: './inicio.css',
})
export class Inicio {
  readonly resumen = input.required<Resumen>();
  /** Segmento de la tabla, tal como viene en la dirección: `?segmento=2`. */
  readonly segmento = input<string>();

  protected readonly alCorte = inject(Datos).alCorte;

  protected readonly mutualistas = computed(
    () => this.resumen().segmentos.find(({ id }) => id === 'M')?.entidades ?? 0,
  );
  protected readonly cooperativas = computed(
    () => this.resumen().entidades.length - this.mutualistas(),
  );

  protected readonly tarjetas = computed(() => {
    const { destacadas, entidades, segmentos } = this.resumen();
    const alcance = new Map<IdSegmento, Alcances>();
    return destacadas.flatMap((id) => {
      const entidad = entidades.find((una) => una.id === id);
      const segmento = segmentos.find((uno) => uno.id === entidad?.segmento);
      if (!entidad || !segmento) return [];
      if (!alcance.has(segmento.id)) alcance.set(segmento.id, alcances(segmento, entidades));
      return [{ entidad, segmento, alcances: alcance.get(segmento.id)! }];
    });
  });

  protected readonly elegido = computed(() => {
    const { segmentos } = this.resumen();
    return segmentos.find(({ id }) => id === this.segmento()?.toUpperCase()) ?? segmentos[0];
  });
  protected readonly filas = computed(() =>
    this.resumen().entidades.filter(({ segmento }) => segmento === this.elegido().id),
  );

  constructor() {
    inject(Pagina).describir(
      'Cooperativas en cifras',
      'Compara las cooperativas de ahorro y crédito de Ecuador con la media de su segmento, con datos públicos de la SEPS.',
    );
  }
}
