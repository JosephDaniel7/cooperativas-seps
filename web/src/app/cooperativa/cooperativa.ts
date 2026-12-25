import { Component, computed, effect, inject, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Buscador } from '../comun/buscador';
import { nombreDeMedia } from '../datos/comparacion';
import { Ficha } from '../datos/datos';
import { dolares, frenteALaMedia, mes, porcentaje, variacion } from '../datos/formato';
import { INDICADORES } from '../datos/indicadores';
import { Partida } from '../datos/modelos';
import { Pagina } from '../datos/pagina';
import { Grafico } from './grafico';
import { Meses } from './meses';

const PARTIDAS: [Partida, string][] = [
  ['activo', 'Activo'],
  ['cartera', 'Créditos'],
  ['depositos', 'Depósitos'],
  ['patrimonio', 'Patrimonio'],
];

@Component({
  selector: 'app-cooperativa',
  imports: [Buscador, Grafico, Meses, RouterLink],
  host: { class: 'ancho' },
  templateUrl: './cooperativa.html',
  styleUrl: './cooperativa.css',
})
export class Cooperativa {
  readonly ficha = input.required<Ficha>();

  protected readonly entidad = computed(() => this.ficha().entidad);
  protected readonly segmento = computed(() => this.ficha().segmento);
  protected readonly nombreDeMedia = computed(() => nombreDeMedia(this.segmento().id));
  protected readonly meses = computed(() => this.segmento().meses);

  /** Mes señalado en todos los gráficos a la vez. De entrada, el último. */
  protected readonly senalado = linkedSignal(() => this.meses().length - 1);
  protected readonly mes = computed(() => mes(this.meses()[this.senalado()]));
  protected readonly corte = computed(() => mes(this.meses().at(-1)!));

  protected readonly balance = computed(() =>
    PARTIDAS.map(([id, nombre]) => {
      const { saldo, variacion: cambio } = this.entidad().balance[id];
      return {
        nombre,
        saldo: dolares(saldo),
        cambio: cambio === null ? '' : `${variacion(cambio)} en un año`,
      };
    }),
  );

  protected readonly indicadores = computed(() =>
    INDICADORES.map((indicador) => ({
      ...indicador,
      propia: this.entidad().series[indicador.id],
      media: this.segmento().series[indicador.id],
    })),
  );
  protected readonly lecturas = computed(() => {
    const i = this.senalado();
    return this.indicadores().map(({ propia, media }) => ({
      propia: porcentaje(propia[i]),
      media: porcentaje(media[i]),
      distancia: frenteALaMedia(propia[i], media[i]),
    }));
  });

  /** Cambios de segmento dentro del periodo que muestran los gráficos. */
  protected readonly cambios = computed(() =>
    this.entidad()
      .cambios.map(({ fecha, de, a }) => `del segmento ${de} al ${a} en ${mes(fecha)}`)
      .join(' y '),
  );

  constructor() {
    const pagina = inject(Pagina);
    effect(() => {
      const { nombre } = this.entidad();
      pagina.describir(
        `${nombre} | Cooperativas en cifras`,
        `Morosidad, cobertura, liquidez, patrimonio y crecimiento de ${nombre} frente a la media de su segmento, a ${this.corte()}.`,
      );
    });
  }
}
