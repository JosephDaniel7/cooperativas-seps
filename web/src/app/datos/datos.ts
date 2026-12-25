import { HttpClient } from '@angular/common/http';
import { computed, inject, Service } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, map, Observable, shareReplay, switchMap } from 'rxjs';
import { mes } from './formato';
import { Entidad, Metodo, Resumen, Segmento } from './modelos';

export interface Ficha {
  entidad: Entidad;
  segmento: Segmento;
}

/** Lee los archivos JSON ya calculados que se publican junto con la web. */
@Service()
export class Datos {
  private readonly http = inject(HttpClient);

  private readonly corte = toSignal(
    this.leer<{ corte: string }>('corte').pipe(
      map(({ corte }) => corte),
      catchError(() => EMPTY),
    ),
  );
  /** « a noviembre de 2026», para completar una frase; vacío si no se pudo leer. */
  readonly alCorte = computed(() => {
    const corte = this.corte();
    return corte ? ` a ${mes(corte)}` : '';
  });
  readonly metodo = this.leer<Metodo>('metodo');
  readonly resumen = this.leer<Resumen>('resumen').pipe(
    shareReplay({ bufferSize: 1, refCount: false }),
  );

  /** La entidad y el segmento con el que se compara. */
  ficha(id: string): Observable<Ficha> {
    return this.leer<Entidad>(`entidades/${encodeURIComponent(id)}`).pipe(
      switchMap((entidad) =>
        this.leer<Segmento>(`segmentos/${entidad.segmento.toLowerCase()}`).pipe(
          map((segmento) => ({ entidad, segmento })),
        ),
      ),
    );
  }

  private leer<T>(archivo: string): Observable<T> {
    return this.http.get<T>(`datos/${archivo}.json`);
  }
}
