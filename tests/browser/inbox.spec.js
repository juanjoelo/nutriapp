import { test, expect } from '@playwright/test';

test('notifications open exact orders and appointments, mark read and delete without removing the event', async ({
  page,
}, testInfo) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/admin?section=notificaciones');
  await page.getByLabel('Tu email', { exact: true }).fill('owner@example.test');
  await page.getByLabel('Contraseña', { exact: true }).fill('browser-test-password');
  await page.getByRole('button', { name: 'Entrar a mi centro de comando' }).click();
  await expect(page.getByRole('heading', { name: 'Notificaciones.' })).toBeVisible();
  await page.getByRole('button', { name: 'Actualizar', exact: true }).click();
  const sale = page.locator('.inbox-card').filter({ hasText: 'Nueva venta' }).first();
  await expect(sale).toBeVisible();
  await sale.getByRole('button', { name: 'Ver pedido' }).click();
  await expect(page).toHaveURL(/section=pedidos&order=/);
  await expect(page.locator('.order-card[open]')).toHaveCount(1);
  await expect(page.locator('.order-card-body')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Notificaciones.' })).toBeVisible();
  const appointment = page.locator('.inbox-card').filter({ hasText: 'Paciente de notificación' });
  await appointment.getByRole('button', { name: 'Ver turno' }).click();
  await expect(page).toHaveURL(/section=turnos&appointment=/);
  await expect(page.getByText('Paciente de notificación', { exact: false }).first()).toBeVisible();
  await expect(page.locator('.appointment-card details[open]').first()).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Notificaciones.' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('notificaciones.png'), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const count = await page.locator('.inbox-card').count();
  await page
    .locator('.inbox-card')
    .filter({ hasText: 'Nueva venta' })
    .first()
    .getByRole('button', { name: /Eliminar aviso/ })
    .click();
  await expect(page.locator('.inbox-card')).toHaveCount(count - 1);
  await page.reload();
  await expect(page.locator('.inbox-card')).toHaveCount(count - 1);
  const markAll = page.getByRole('button', { name: 'Marcar todos como leídos' });
  if (await markAll.isEnabled()) await markAll.click();
  await page.getByRole('button', { name: 'Sin leer', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Estás al día.' })).toBeVisible();
  expect(errors).toEqual([]);
});
