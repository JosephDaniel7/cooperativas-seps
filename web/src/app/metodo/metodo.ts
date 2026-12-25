import { Component, computed, inject, input } from '@angular/core';
import { mes, numero } from '../datos/formato';
import { Metodo, Par } from '../datos/modelos';
import { Pagina } from '../datos/pagina';
import { FORMULAS } from './formulas';

const COLUMNAS = [
  { id: 'activo', nombre: 'Activo' },
  { id: 'morosidad', nombre: 'Morosidad' },
  { id: 'cobertura', nombre: 'Cobertura' },
  { id: 'liquidez', nombre: 'Liquidez' },
  { id: 'patrimonio_activo', nombre: 'Patrimonio sobre activos' },
] as const;

const CUATRO = new Intl.NumberFormat('es-EC', {
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
});
const EXACTO = new Intl.NumberFormat('es-EC', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

@Component({
  selector: 'app-metodo',
  host: { class: 'ancho' },
  templateUrl: './metodo.html',
  styleUrl: './metodo.css',
})
export class PaginaMetodo {
  readonly metodo = input.required<Metodo>();

  protected readonly mes = mes;
  protected readonly numero = numero;
  protected readonly columnas = COLUMNAS;
  protected readonly contraste = computed(() => this.metodo().contraste);

  /** Cada fórmula con las cuentas contables que se usaron al cargar los datos. */
  protected readonly formulas = computed(() =>
    FORMULAS.map((formula) => ({
      ...formula,
      partes: formula.partes.map(({ nombre, partidas }) => ({
        nombre,
        cuentas: partidas
          .flatMap((partida) => this.metodo().partidas[partida])
          .map(({ cuenta, signo }, i) =>
            signo < 0 ? `${i ? ' ' : ''}− ${cuenta}` : `${i ? ' + ' : ''}${cuenta}`,
          )
          .join(''),
      })),
    })),
  );

  protected readonly comparadas = computed(() =>
    this.contraste().destacadas.map((entidad) => ({
      nombre: entidad.nombre,
      origenes: ['Esta web', 'Boletín'].map((origen, i) => ({
        origen,
        valores: COLUMNAS.map(({ id }) => escribir(id, entidad[id], i)),
      })),
    })),
  );

  constructor() {
    inject(Pagina).describir(
      'Método | Cooperativas en cifras',
      'De dónde salen las cifras de cada cooperativa, cómo se calculan y cómo se comprueban con el boletín oficial de la SEPS.',
    );
  }
}

function escribir(columna: string, par: Par, origen: number): string {
  return columna === 'activo'
    ? `$${EXACTO.format(par[origen])}`
    : `${CUATRO.format(par[origen])}\u00a0%`;
}
