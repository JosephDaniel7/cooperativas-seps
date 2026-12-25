import { Component, computed, input, model } from '@angular/core';
import { mes, mesCorto, numero, porcentaje } from '../datos/formato';
import { Serie } from '../datos/modelos';
import { crearEscala, posicion, trazo } from './escala';

/**
 * Evolución de la cooperativa y de la media de su segmento. El mes señalado se comparte entre
 * todos los gráficos de la página; con el teclado se mueve mediante un control deslizante.
 */
@Component({
  selector: 'app-grafico',
  templateUrl: './grafico.html',
  styleUrl: './grafico.css',
})
export class Grafico {
  readonly nombre = input.required<string>();
  readonly meses = input.required<string[]>();
  readonly propia = input.required<Serie>();
  readonly media = input.required<Serie>();
  /** Posición del mes señalado dentro de `meses`. */
  readonly mes = model.required<number>();

  protected readonly escala = computed(() => crearEscala([...this.propia(), ...this.media()]));
  protected readonly marcas = computed(() =>
    this.escala().marcas.map((valor) => ({
      texto: `${numero(valor)}\u00a0%`,
      altura: this.escala().altura(valor),
      cero: valor === 0,
    })),
  );
  protected readonly lineas = computed(() => ({
    propia: trazo(this.propia(), this.escala().altura),
    media: trazo(this.media(), this.escala().altura),
  }));
  protected readonly anios = computed(() =>
    this.meses().flatMap((fecha, i) =>
      fecha.endsWith('-01')
        ? [{ anio: fecha.slice(0, 4), x: posicion(i, this.meses().length) }]
        : [],
    ),
  );
  protected readonly ultimo = computed(() => this.meses().length - 1);

  protected readonly senalado = computed(() => {
    const i = this.mes();
    const propia = this.propia()[i];
    const media = this.media()[i];
    const { altura } = this.escala();
    return {
      x: posicion(i, this.meses().length),
      mes: mesCorto(this.meses()[i]),
      propia: propia === null ? null : altura(propia),
      media: media === null ? null : altura(media),
      lectura: `${mes(this.meses()[i])}: ${porcentaje(propia)}; media, ${porcentaje(media)}`,
    };
  });

  protected apuntar(evento: PointerEvent): void {
    const { left, width } = (evento.currentTarget as HTMLElement).getBoundingClientRect();
    const indice = Math.round(((evento.clientX - left) / width) * this.ultimo());
    this.mes.set(Math.max(0, Math.min(this.ultimo(), indice)));
  }

  /** El ratón deja de señalar al salir; con el dedo, el mes elegido se queda. */
  protected soltar(evento: PointerEvent): void {
    if (evento.pointerType === 'mouse') this.mes.set(this.ultimo());
  }

  protected deslizar(evento: Event): void {
    this.mes.set((evento.target as HTMLInputElement).valueAsNumber);
  }
}
