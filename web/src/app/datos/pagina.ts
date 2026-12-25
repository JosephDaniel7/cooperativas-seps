import { inject, Service } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

/** Título y descripción de cada página, también para cuando se comparte el enlace. */
@Service()
export class Pagina {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  describir(titulo: string, descripcion: string): void {
    this.title.setTitle(titulo);
    this.meta.updateTag({ name: 'description', content: descripcion });
    this.meta.updateTag({ property: 'og:title', content: titulo });
    this.meta.updateTag({ property: 'og:description', content: descripcion });
  }
}
