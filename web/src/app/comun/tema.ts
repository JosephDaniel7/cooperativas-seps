import { afterNextRender, Component, DOCUMENT, inject } from '@angular/core';

/** Cambia entre claro y oscuro. Sigue al sistema hasta que la persona elige. */
@Component({
  selector: 'app-tema',
  template: `
    <button type="button" aria-label="Cambiar entre modo claro y oscuro" (click)="cambiar()">
      <svg class="icono luna" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" />
      </svg>
      <svg class="icono sol" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path
          d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
        />
      </svg>
    </button>
  `,
  styles: `
    button {
      display: grid;
      place-items: center;
      width: 2.75rem;
      height: 2.75rem;
      margin-right: -0.75rem;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: none;
      color: var(--tenue);
    }
    button:hover {
      color: var(--texto);
    }
    /* Los dos iconos se superponen y cada tema deja ver el suyo. */
    svg {
      grid-area: 1 / 1;
    }
    .luna {
      stroke: light-dark(currentColor, transparent);
    }
    .sol {
      stroke: light-dark(transparent, currentColor);
    }
  `,
})
export class Tema {
  private readonly documento = inject(DOCUMENT);
  private readonly raiz = this.documento.documentElement;

  constructor() {
    afterNextRender(() => this.colorearBarra());
  }

  protected cambiar(): void {
    const actual = this.raiz.dataset['tema'];
    const oscuro = actual
      ? actual === 'oscuro'
      : matchMedia('(prefers-color-scheme: dark)').matches;
    const nuevo = oscuro ? 'claro' : 'oscuro';
    this.raiz.dataset['tema'] = nuevo;
    this.colorearBarra();
    try {
      localStorage.setItem('tema', nuevo);
    } catch {
      // Sin almacenamiento, el cambio dura lo que la visita.
    }
  }

  /** En el móvil, la barra del navegador sigue el tema elegido y no el del sistema. */
  private colorearBarra(): void {
    if (!this.raiz.dataset['tema']) return;
    const color = getComputedStyle(this.documento.body).backgroundColor;
    for (const meta of this.documento.querySelectorAll('meta[name="theme-color"]')) {
      meta.setAttribute('content', color);
    }
  }
}
