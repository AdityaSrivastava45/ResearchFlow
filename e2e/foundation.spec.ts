import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/** Sprint 1 foundation smoke: frontend ↔ backend communication and accessibility basics. */
test('AC-080 / AC-081 health and readiness via API', async ({ request }) => {
  const health = await request.get('http://127.0.0.1:3000/health');
  expect(health.status()).toBe(200);
  const healthBody = (await health.json()) as { status: string };
  expect(healthBody.status).toBe('ok');
  expect(health.headers()['x-request-id']).toMatch(/^req_/);

  const ready = await request.get('http://127.0.0.1:3000/ready');
  expect(ready.status()).toBe(200);
  expect(await ready.json()).toEqual({ status: 'ready' });
});

test('G1 web shell communicates with the API and has no horizontal overflow at 360px', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'ResearchFlow is ready to build on' }),
  ).toBeVisible();
  await expect(page.getByText('Operational')).toBeVisible();
  await expect(page.getByText('Ready')).toBeVisible();

  await page.setViewportSize({ width: 360, height: 800 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
});

test('NFR-006 foundation page has no serious or critical axe violations', async ({ page }) => {
  await page.goto('/');
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const serious = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical',
  );
  expect(serious).toEqual([]);
});
