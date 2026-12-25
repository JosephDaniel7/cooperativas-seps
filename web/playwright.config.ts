import { defineConfig, devices } from '@playwright/test';

const direccion = 'http://localhost:4300/cooperativas-seps/';

/** Prueba la web ya compilada, servida igual que en GitHub Pages. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: direccion, trace: 'retain-on-failure' },
  projects: [
    { name: 'escritorio', use: { viewport: { width: 1280, height: 800 } } },
    {
      name: 'móvil',
      use: { ...devices['Pixel 7'], viewport: { width: 360, height: 740 } },
    },
  ],
  webServer: {
    command: 'node e2e/servidor.mjs',
    url: direccion,
    reuseExistingServer: !process.env['CI'],
  },
});
