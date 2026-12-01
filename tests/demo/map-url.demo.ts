import { expect, test } from './fixtures';

// The map keeps its state in the URL: open it on "Where to start", pick a suggestion, follow a
// theme, then reload and land on the same view. A small overlay shows the address as it
// changes. Recorded as demos/map-url.{mp4,gif}.
test('map url', async ({ page, pause }) => {
  const showUrl = () =>
    page.evaluate(() => {
      const box = document.createElement('div');
      box.style.cssText =
        'position:fixed;left:12px;bottom:12px;z-index:99999;padding:6px 10px;background:rgba(0,0,0,.85);' +
        'border:1px solid #86927d;color:#f4d08a;font:12px ui-monospace,monospace;pointer-events:none';
      document.body.appendChild(box);
      const paint = () => (box.textContent = location.pathname + location.search + location.hash);
      paint();
      setInterval(paint, 100);
    });

  await page.goto('/map/');
  await expect(page.locator('#map-workspace')).toHaveAttribute('data-map-ready', 'true');
  await page.getByRole('button', { name: 'Maximize map' }).click();
  await expect(page.locator('#map-workspace')).toHaveClass(/is-expanded/);
  await showUrl();
  await expect(page.locator('#panel-title')).toHaveText('Where to start');
  await pause(1600);

  const suggestion = page.locator('#panel-conns .relation-suggestion button').first();
  await suggestion.hover();
  await pause(400);
  await suggestion.click();
  await expect(page).toHaveURL(/#film:/);
  await pause(1600);

  const picker = page.locator('#map-theme');
  const tag = (await picker.locator('option:not([value=""])').nth(1).getAttribute('value'))!;
  await picker.selectOption(tag);
  await expect(page).toHaveURL(/tag=/);
  await pause(1800);

  await page.reload();
  await expect(page.locator('#map-workspace')).toHaveAttribute('data-map-ready', 'true');
  await page.getByRole('button', { name: 'Maximize map' }).click();
  await showUrl();
  await expect(page.locator('#panel-title')).toHaveText(tag);
  await pause(2000);
});
