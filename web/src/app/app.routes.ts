import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, Routes } from '@angular/router';
import { NoEncontrada, SinDatos } from './avisos/avisos';
import { Datos } from './datos/datos';
import { Inicio } from './inicio/inicio';

export const routes: Routes = [
  {
    path: '',
    component: Inicio,
    resolve: { resumen: () => inject(Datos).resumen },
  },
  {
    path: 'cooperativa/:id',
    loadComponent: () => import('./cooperativa/cooperativa').then((m) => m.Cooperativa),
    resolve: {
      ficha: ({ paramMap }: ActivatedRouteSnapshot) => inject(Datos).ficha(paramMap.get('id')!),
    },
  },
  {
    path: 'metodo',
    loadComponent: () => import('./metodo/metodo').then((m) => m.PaginaMetodo),
    resolve: { metodo: () => inject(Datos).metodo },
  },
  { path: 'sin-datos', component: SinDatos },
  { path: '404', component: NoEncontrada },
  { path: '**', component: NoEncontrada },
];
