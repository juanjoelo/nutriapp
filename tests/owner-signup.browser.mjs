// Isolated end-to-end enrollment. The only mocked boundary is email delivery.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { createApp } from '../server/app.js';
import { readConfig } from '../server/config.js';
const browser = await chromium.launch();
try {
  for (const width of [390, 1440]) {
    const dir = mkdtempSync(path.join(tmpdir(), 'nutriapp-signup-browser-'));
    const sent = [];
    const runtime = await createApp(
      readConfig({
        DATA_DIR: dir,
        APP_URL: 'http://127.0.0.1:4186',
        OWNER_EMAIL: 'owner@example.test',
      }),
      {
        disableAutoMail: true,
        mail: {
          async send(message) {
            sent.push(message);
          },
        },
      },
    );
    const server = await new Promise((resolve) => {
      const listener = runtime.app.listen(4186, '127.0.0.1', () => resolve(listener));
    });
    const context = await browser.newContext({ viewport: { width, height: 1000 } });
    try {
      const page = await context.newPage(),
        errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto('http://127.0.0.1:4186/admin');
      await page.getByRole('button', { name: 'Crear mi cuenta', exact: true }).click();
      await page.getByLabel('Tu email').fill('owner@example.test');
      await page.getByRole('button', { name: 'Enviar código de verificación' }).click();
      await page.getByLabel('Código de verificación').waitFor();
      assert.equal(sent.length, 1);
      const code = sent[0].text.match(/es: (\d{6})/)[1];
      await page.getByLabel('Código de verificación').fill(code);
      await page.getByLabel('Crear contraseña', { exact: true }).fill('isolated-browser-password');
      await page.getByLabel('Repetir contraseña').fill('isolated-browser-password');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      mkdirSync('data/signup-review', { recursive: true });
      // Do not capture a verification code or password in screenshots.
      await page.getByLabel('Código de verificación').fill('');
      await page.screenshot({ path: `data/signup-review/signup-${width}.png`, fullPage: true });
      await page.getByLabel('Código de verificación').fill(code);
      await page.getByRole('button', { name: 'Verificar y entrar al panel' }).click();
      await page.getByRole('heading', { name: 'Así crece tu tienda.' }).waitFor();
      await page.reload();
      await page.getByRole('heading', { name: 'Así crece tu tienda.' }).waitFor();
      await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
      await page.getByLabel('Tu email').fill('owner@example.test');
      await page.getByLabel('Contraseña', { exact: true }).fill('isolated-browser-password');
      await page.getByRole('button', { name: 'Entrar a mi centro de comando' }).click();
      await page.getByRole('heading', { name: 'Así crece tu tienda.' }).waitFor();
      assert.deepEqual(errors, []);
      console.log(
        JSON.stringify({
          width,
          signup: true,
          sessionSurvivesReload: true,
          passwordLogin: true,
          externalEmails: 0,
        }),
      );
    } finally {
      await context.close();
      await new Promise((resolve) => server.close(resolve));
      await runtime.db.close();
      rmSync(dir, { recursive: true, force: true });
    }
  }
} finally {
  await browser.close();
}
