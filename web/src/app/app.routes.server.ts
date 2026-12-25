import { inject } from '@angular/core';
import { RenderMode, ServerRoute } from '@angular/ssr';
import { firstValueFrom } from 'rxjs';
import { Datos } from './datos/datos';

/** Todas las páginas se generan al compilar: no hace falta ningún servidor. */
export const serverRoutes: ServerRoute[] = [
  {
    path: 'cooperativa/:id',
    renderMode: RenderMode.Prerender,
    async getPrerenderParams() {
      const { entidades } = await firstValueFrom(inject(Datos).resumen);
      return entidades.map(({ id }) => ({ id }));
    },
  },
  { path: '**', renderMode: RenderMode.Prerender },
];
