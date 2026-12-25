import { Component, computed, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { nombreDeMedia } from '../datos/comparacion';
import { millones, porcentaje } from '../datos/formato';
import { INDICADORES } from '../datos/indicadores';
import { EntidadResumida, SegmentoResumido, Valores } from '../datos/modelos';

type Columna = keyof Valores;
interface Orden {
  campo: Columna | 'nombre';
  sentido: 'ascending' | 'descending';
}

/** Entidades de un segmento, con su media fija arriba. Se ordena por cualquier columna. */
@Component({
  selector: 'app-tabla',
  imports: [RouterLink],
  templateUrl: './tabla.html',
  styleUrl: './tabla.css',
})
export class Tabla {
  readonly segmento = input.required<SegmentoResumido>();
  readonly entidades = input.required<EntidadResumida[]>();

  protected readonly columnas: { id: Columna; nombre: string }[] = [
    { id: 'activo', nombre: 'Activo' },
    ...INDICADORES.map(({ id, corto }) => ({ id, nombre: corto })),
  ];
  protected readonly orden = signal<Orden>({ campo: 'activo', sentido: 'descending' });
  /** La única columna de cifras que cabe en un teléfono: la última que se eligió. */
  protected readonly visible = linkedSignal<Orden, Columna>({
    source: this.orden,
    computation: ({ campo }, previo) => (campo === 'nombre' ? (previo?.value ?? 'activo') : campo),
  });

  protected readonly media = computed(() => {
    const segmento = this.segmento();
    return {
      nombre: nombreDeMedia(segmento.id),
      valores: this.escribir({ ...segmento, activo: segmento.activo / segmento.entidades }),
    };
  });
  protected readonly filas = computed(() => {
    const { campo, sentido } = this.orden();
    const signo = sentido === 'ascending' ? 1 : -1;
    return [...this.entidades()]
      .sort((a, b) => {
        if (campo === 'nombre') return signo * a.nombre.localeCompare(b.nombre, 'es');
        // Lo que no tiene dato va siempre al final.
        if (a[campo] === null || b[campo] === null) return a[campo] === null ? 1 : -1;
        return signo * (a[campo] - b[campo]);
      })
      .map((entidad) => ({ ...entidad, valores: this.escribir(entidad) }));
  });

  protected ordenar(campo: Orden['campo']): void {
    this.orden.update((actual) => {
      const primero = campo === 'nombre' ? 'ascending' : 'descending';
      const otro = primero === 'ascending' ? 'descending' : 'ascending';
      const repetido = actual.campo === campo && actual.sentido === primero;
      return { campo, sentido: repetido ? otro : primero };
    });
  }

  protected mostrar(evento: Event): void {
    const campo = (evento.target as HTMLSelectElement).value as Columna;
    this.orden.set({ campo, sentido: 'descending' });
  }

  private escribir(valores: Valores): Record<Columna, string> {
    const textos = this.columnas.map(({ id }) => [
      id,
      id === 'activo' ? millones(valores.activo) : porcentaje(valores[id]),
    ]);
    return Object.fromEntries(textos);
  }
}
