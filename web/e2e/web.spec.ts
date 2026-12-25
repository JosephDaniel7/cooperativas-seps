import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';
// Lo que se espera sale de los propios datos: cambian cada mes.
import resumen from '../public/datos/resumen.json';

const [idFicha] = resumen.destacadas;
const FICHA = `cooperativa/${idFicha}`;
const { nombre: NOMBRE } = resumen.entidades.find(({ id }) => id === idFicha)!;

test.describe('todas las páginas son accesibles y caben en la pantalla', () => {
  for (const [pagina, ruta] of [
    ['inicio', './'],
    ['ficha', FICHA],
    ['método', 'metodo'],
    ['aviso', 'no-existe'],
  ]) {
    for (const [tema, colorScheme] of [
      ['claro', 'light'],
      ['oscuro', 'dark'],
    ] as const) {
      test(`${pagina}, en ${tema}`, async ({ page }) => {
        const errores: string[] = [];
        page.on('pageerror', ({ message }) => errores.push(message));
        page.on('console', (mensaje) => {
          if (mensaje.type() === 'error') errores.push(mensaje.text());
        });

        await page.emulateMedia({ colorScheme });
        await page.goto(ruta, { waitUntil: 'networkidle' });

        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id, nodes }) => [id, nodes.map((n) => n.html)])).toEqual([]);
        const sobrante = () => document.documentElement.scrollWidth - window.innerWidth;
        expect(await page.evaluate(sobrante)).toBeLessThanOrEqual(0);
        expect(errores.filter((error) => !error.includes('status of 404'))).toEqual([]);
      });
    }
  }
});

const buscador = (page: Page) => ({
  campo: page.getByRole('combobox', { name: 'Busca por nombre o siglas' }),
  sugerencias: page.getByRole('listbox', { name: 'Busca por nombre o siglas' }).getByRole('option'),
});

test('encuentra una cooperativa por sus siglas y abre su ficha', async ({ page }) => {
  const { campo, sugerencias } = buscador(page);
  await page.goto('./');
  await campo.fill('coopmego');
  await expect(sugerencias).toHaveText([/Vicentina Manuel Esteban Godoy Ortega/]);
  await campo.press('Enter');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Vicentina Manuel Esteban Godoy Ortega',
  );
  await expect(page.getByRole('main')).toBeFocused();
});

test('atiende lo que se escribe antes de que termine de cargar', async ({ page }) => {
  let soltar = () => {};
  const espera = new Promise<void>((resolve) => (soltar = resolve));
  await page.route('**/*.js', async (route) => {
    await espera;
    await route.continue();
  });
  await page.goto('./', { waitUntil: 'commit' });
  const { campo, sugerencias } = buscador(page);
  await campo.pressSequentially('coopmego');
  soltar();
  await expect(sugerencias).toHaveCount(1);
  await expect(campo).toHaveValue('coopmego');
});

test('cambia de segmento sin mover la página y ordena la tabla', async ({ page, isMobile }) => {
  await page.goto('./');
  const segmento = resumen.segmentos.find(({ id }) => id === '2')!;
  const propias = resumen.entidades.filter((entidad) => entidad.segmento === '2');
  const enlace = page.getByRole('link', { name: segmento.nombre });
  await enlace.scrollIntoViewIfNeeded();
  const antes = await page.evaluate(() => window.scrollY);
  await enlace.click();

  await expect(page).toHaveURL(/\?segmento=2$/);
  const nombres = page.locator('app-tabla tbody th');
  await expect(nombres).toHaveCount(propias.length);
  await expect(nombres.first()).toHaveText(propias[0].nombre);
  expect(await page.evaluate(() => window.scrollY)).toBe(antes);

  if (isMobile) await page.getByLabel('Indicador').selectOption('Liquidez');
  else await page.getByRole('button', { name: 'Liquidez' }).click();
  const mayor = propias.reduce((a, b) => ((b.liquidez ?? 0) > (a.liquidez ?? 0) ? b : a));
  await expect(nombres.first()).toHaveText(mayor.nombre);
});

test('los cinco gráficos muestran el mismo mes', async ({ page, isMobile }) => {
  await page.goto(FICHA);
  const mes = page.getByRole('slider', { name: 'Mes del gráfico de Morosidad' });
  const lecturas = page.locator('.distancia');
  const ultimo = await lecturas.first().innerText();

  if (isMobile)
    await page
      .locator('.lienzo')
      .first()
      .tap({ position: { x: 20, y: 40 } });
  else await mes.press('ArrowLeft');

  await expect(lecturas.first()).not.toHaveText(ultimo);
  const senalado = (await mes.getAttribute('aria-valuetext'))!.split(':')[0];
  await expect(lecturas).toHaveText(Array(5).fill(new RegExp(`en ${senalado}$`)));
});

test('ofrece los datos del gráfico en una tabla', async ({ page }) => {
  await page.goto(FICHA);
  await page.getByText('Ver los datos').first().click();
  const tabla = page.getByRole('region', { name: 'Morosidad, mes a mes' });
  await expect(tabla.getByRole('row').nth(1)).toContainText('%');
});

test('recuerda el tema elegido', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./');
  const fondo = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const claro = await fondo();
  await page.getByRole('button', { name: 'Cambiar entre modo claro y oscuro' }).click();
  const oscuro = await fondo();
  expect(oscuro).not.toBe(claro);
  await page.reload();
  expect(await fondo()).toBe(oscuro);
});

test('avisa si una dirección no existe', async ({ page }) => {
  const respuesta = await page.goto('cooperativa/no-existe');
  expect(respuesta?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Esta página no existe');
});

test('si los datos no cargan, avisa y permite volver a intentarlo', async ({ page }) => {
  await page.goto('./');
  await page.route('**/datos/entidades/**', (route) => route.abort());
  await page.getByRole('heading', { name: NOMBRE }).getByRole('link').click();
  const titulo = page.getByRole('heading', { level: 1 });
  await expect(titulo).toHaveText('No se pudieron cargar los datos');
  await expect(page).toHaveURL(new RegExp(`${FICHA}$`));

  await page.unrouteAll();
  await page.getByRole('button', { name: 'Volver a intentar' }).click();
  await expect(titulo).toHaveText(NOMBRE);
});

test.describe('sin JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('la ficha se lee completa', async ({ page }) => {
    await page.goto(FICHA);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(NOMBRE);
    await expect(page.locator('.distancia')).toHaveCount(5);
    await expect(page.locator('.linea-propia').first()).toHaveAttribute('d', /^M.+L/);
  });
});
