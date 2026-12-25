import { Component, ElementRef, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { distinctUntilChanged, filter, map, skip } from 'rxjs';
import { Datos } from './datos/datos';
import { Tema } from './comun/tema';

/** Marco común: barra, página y pie con la fuente y la fecha del corte. */
@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, Tema],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly alCorte = inject(Datos).alCorte;
  private readonly contenido = viewChild.required<ElementRef<HTMLElement>>('contenido');

  constructor() {
    // Al cambiar de página, el foco pasa al contenido nuevo.
    inject(Router)
      .events.pipe(
        filter((evento) => evento instanceof NavigationEnd),
        map((evento) => evento.urlAfterRedirects.split(/[?#]/)[0]),
        distinctUntilChanged(),
        skip(1),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.contenido().nativeElement.focus({ preventScroll: true }));
  }
}
