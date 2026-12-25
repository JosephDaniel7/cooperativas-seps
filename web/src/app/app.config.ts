import { HttpErrorResponse } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  PLATFORM_ID,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import {
  NavigationError,
  provideRouter,
  RedirectCommand,
  Router,
  withComponentInputBinding,
  withInMemoryScrolling,
  withNavigationErrorHandler,
} from '@angular/router';
import { routes } from './app.routes';

/** Muestra un aviso sin cambiar la dirección, para poder recargar la misma página. */
function avisar({ error, url }: NavigationError): RedirectCommand | void {
  // Al generar las páginas, un dato que falta tiene que detener el proceso.
  if (isPlatformServer(inject(PLATFORM_ID))) return;
  const falta = error instanceof HttpErrorResponse && error.status === 404;
  const aviso = inject(Router).parseUrl(falta ? '/404' : '/sin-datos');
  return new RedirectCommand(aviso, { browserUrl: url });
}

export const navegacion = provideRouter(
  routes,
  withComponentInputBinding(),
  withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
  withNavigationErrorHandler(avisar),
);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    navegacion,
    // Lo que se pulsa o se escribe antes de que cargue el código se atiende después.
    provideClientHydration(withEventReplay()),
  ],
};
