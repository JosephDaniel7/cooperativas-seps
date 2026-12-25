import { Component, computed, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { catchError, filter, map, of, switchMap } from 'rxjs';
import { buscar } from '../datos/busqueda';
import { Datos } from '../datos/datos';
import { EntidadResumida } from '../datos/modelos';

const MAXIMO = 7;
let siguiente = 0;

/** Búsqueda por nombre con sugerencias. Sigue el patrón «combobox» de las guías ARIA. */
@Component({
  selector: 'app-buscador',
  templateUrl: './buscador.html',
  styleUrl: './buscador.css',
})
export class Buscador {
  readonly etiqueta = input('Busca por nombre o siglas');
  /** Si no se le dan, las pide cuando la persona entra en el campo. */
  readonly entidades = input<EntidadResumida[]>();

  private readonly router = inject(Router);
  private readonly datos = inject(Datos);
  private readonly campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');

  protected readonly id = `buscador-${siguiente++}`;
  protected readonly enfocado = signal(false);
  protected readonly cerrado = signal(false);
  protected readonly texto = signal('');
  protected readonly activa = signal(0);

  private readonly pedidas = toSignal(
    toObservable(this.enfocado).pipe(
      filter((enfocado) => enfocado && !this.entidades()),
      switchMap(() =>
        this.datos.resumen.pipe(
          map(({ entidades }) => entidades),
          catchError(() => of(undefined)),
        ),
      ),
    ),
  );
  private readonly encontradas = computed(() => {
    const entidades = this.entidades() ?? this.pedidas();
    return entidades ? buscar(entidades, this.texto()) : undefined;
  });
  protected readonly opciones = computed(() => this.encontradas()?.slice(0, MAXIMO) ?? []);
  protected readonly abierto = computed(
    () => this.enfocado() && !this.cerrado() && !!this.texto().trim() && !!this.encontradas(),
  );
  protected readonly aviso = computed(() => {
    if (!this.abierto()) return '';
    const cuantas = this.encontradas()?.length ?? 0;
    return cuantas === 1 ? '1 resultado' : `${cuantas || 'Sin'} resultados`;
  });

  protected escribir(evento: Event): void {
    this.texto.set((evento.target as HTMLInputElement).value);
    this.activa.set(0);
    this.cerrado.set(false);
  }

  protected teclear(evento: KeyboardEvent): void {
    const total = this.opciones().length;
    const paso = { ArrowDown: 1, ArrowUp: -1 }[evento.key];
    if (paso && total) {
      if (this.abierto()) this.activa.update((activa) => (activa + paso + total) % total);
      this.cerrado.set(false);
      evento.preventDefault();
    } else if (evento.key === 'Enter' && this.abierto() && total) {
      this.abrir(this.opciones()[this.activa()]);
    } else if (evento.key === 'Escape' && this.abierto()) {
      this.cerrado.set(true);
      evento.preventDefault();
    }
  }

  protected abrir(entidad: EntidadResumida): void {
    const campo = this.campo().nativeElement;
    campo.value = '';
    campo.blur();
    this.texto.set('');
    void this.router.navigate(['/cooperativa', entidad.id]);
  }
}
