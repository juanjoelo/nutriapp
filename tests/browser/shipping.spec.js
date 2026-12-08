import { test, expect } from '@playwright/test';

test('owner connects, reloads and disconnects shipping without exposing credentials', async ({
  page,
}, testInfo) => {
  await page.goto('/admin?section=pedidos');
  await page.getByLabel('Tu email', { exact: true }).fill('owner@example.test');
  await page.getByLabel('Contraseña', { exact: true }).fill('browser-test-password');
  await page.getByRole('button', { name: 'Entrar a mi centro de comando' }).click();
  const panel = page.locator('.shipping-connection');
  await expect(panel).toBeVisible();
  await expect(panel).not.toHaveAttribute('open', '');
  await panel.locator(':scope > summary').click();
  await panel.getByText('Cómo conseguir los datos de conexión', { exact: true }).click();
  await expect(panel.getByRole('link', { name: 'formulario oficial de integración' })).toHaveAttribute(
    'href', 'https://www.correoargentino.com.ar/MiCorreo/public/contact',
  );
  await expect(panel).toContainText('incluidos los ceros iniciales');
  await panel.getByText('Texto para solicitar las credenciales', { exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('guia-correo.png'), fullPage: true });
  await panel.getByText('Cómo conseguir los datos de conexión', { exact: true }).click();
  await panel.getByLabel('Usuario API de Correo').fill('fixture-api-user');
  await panel.getByLabel('Contraseña API de Correo').fill('fixture-api-password');
  await panel.getByLabel('ID de cliente MiCorreo').fill('0123456789');
  await panel.getByRole('button', { name: 'Verificar y conectar' }).click();
  await expect(panel.locator(':scope > summary')).toContainText('Conectado');
  await page.reload();
  await panel.locator(':scope > summary').click();
  await expect(panel.getByText('ID de cliente: 0123456789', { exact: false })).toBeVisible();
  await expect(panel).not.toContainText('fixture-api-password');
  await expect(panel.getByLabel('Contraseña API de Correo')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('correo.png'), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (testInfo.project.name === 'desktop') {
    await page.setViewportSize({ width: 1440, height: 600 });
    const result = await page.locator('.admin-sidebar').evaluate((el) => {
      el.scrollTop = el.scrollHeight;
      return { hidden: getComputedStyle(el).scrollbarWidth, scrollable: el.scrollTop > 0 };
    });
    expect(result).toEqual({ hidden: 'none', scrollable: true });
  }
  page.on('dialog', (dialog) => dialog.accept());
  await panel.getByRole('button', { name: 'Desconectar Correo' }).click();
  await expect(panel.getByRole('status')).toContainText('Correo desconectado');
  await page.reload();
  await panel.locator(':scope > summary').click();
  await expect(panel.getByLabel('Contraseña API de Correo')).toHaveValue('');
});
