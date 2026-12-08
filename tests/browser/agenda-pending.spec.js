import { test, expect } from '@playwright/test';

test('finished appointments leave pending automatically but remain searchable and unchanged', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/admin?section=turnos');
  await page.getByLabel('Tu email', { exact: true }).fill('owner@example.test');
  await page.getByLabel('Contraseña', { exact: true }).fill('browser-test-password');
  await page.getByRole('button', { name: 'Entrar a mi centro de comando' }).click();
  await expect(page.getByRole('heading', { name: 'Tu agenda.' })).toBeVisible();
  const request = await page.request.get('/api/admin/bookings?q=Paciente');
  const { appointments } = await request.json();
  const upcoming = appointments.find((a) => a.customer.name === 'Paciente por finalizar');
  const previous = appointments.find((a) => a.customer.name === 'Paciente ya finalizó');
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  await page.getByLabel('Desde', { exact: true }).fill(yesterday);
  await expect(
    page.locator('.appointment-card').filter({ hasText: 'Paciente por finalizar' }),
  ).toBeVisible();
  await expect(
    page.locator('.appointment-card').filter({ hasText: 'Paciente ya finalizó' }),
  ).toHaveCount(0);
  await page.clock.fastForward(Math.max(1, upcoming.ends - Date.now() + 1000));
  await expect(
    page.locator('.appointment-card').filter({ hasText: 'Paciente por finalizar' }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Todos e historial' }).click();
  await expect(
    page.locator('.appointment-card').filter({ hasText: 'Paciente ya finalizó' }),
  ).toBeVisible();
  await expect(
    page.locator('.appointment-card').filter({ hasText: 'Paciente por finalizar' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Pendientes', exact: true }).click();
  await page.getByLabel('Buscar paciente').fill('ya finalizo');
  await expect(page.locator('.appointment-card')).toHaveCount(1);
  await expect(page.locator('.appointment-card')).toContainText('Confirmada');
  await page.goto('/admin?section=turnos&appointment=' + previous.id);
  await expect(
    page.locator('.appointment-card[open], .appointment-card details[open]').first(),
  ).toBeVisible();
  const saved = await (await page.request.get('/api/admin/bookings?id=' + previous.id)).json();
  expect(saved.appointments[0].status).toBe('confirmed');
  expect(saved.appointments[0].payment_status).toBe('paid');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
