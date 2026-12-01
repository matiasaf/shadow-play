import { expect, test } from './fixtures';

// Written connections keep their direction: arrows point from the study that declares them,
// and the panel lists what this study says and what other studies say about it.
// Recorded as demos/map-direction.{mp4,gif}.
test('map direction', async ({ page, pause }) => {
  await page.goto('/map/#film:vertigo');
  await expect(page.locator('#map-workspace')).toHaveAttribute('data-map-ready', 'true');
  await page.getByRole('button', { name: 'Maximize map' }).click();
  await expect(page.locator('#map-workspace')).toHaveClass(/is-expanded/);
  await expect(page.locator('#panel-kicker')).toContainText('cited by');
  await pause(1200);

  // Zoom in on Vertigo so the arrowheads read.
  const zoomIn = page.locator('#map-zoom-in');
  await zoomIn.hover();
  await zoomIn.click();
  await pause(900);

  // Glide the panel down to the studies that point here.
  const panel = page.locator('#panel');
  const heading = page.locator('#panel-conns .relation-heading', { hasText: 'From other studies' });
  await panel.hover();
  for (let i = 0; i < 40 && !(await heading.isVisible()); i++) {
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(50);
  }
  await heading.scrollIntoViewIfNeeded();
  for (let i = 0; i < 4; i++) {
    await page.mouse.wheel(0, 60);
    await page.waitForTimeout(60);
  }
  await pause(1500);

  // Open one of them: its own study's note points back at Vertigo.
  const card = page.locator('#panel-conns .relation-idea', { hasText: 'Strangers on a Train' }).first();
  const target = (await card.count()) ? card : heading.locator('xpath=following-sibling::li[contains(@class,"relation-idea")][1]');
  const title = (await target.locator('strong').textContent())!;
  await target.locator('.relation-focus').hover();
  await pause(500);
  await target.locator('.relation-focus').click();
  await expect(page.locator('#panel-title')).toHaveText(title);
  await pause(1500);

  const back = page.locator('#panel-conns .relation-idea', { hasText: 'Vertigo' }).first();
  await back.scrollIntoViewIfNeeded();
  await back.hover();
  await pause(2200);
});
