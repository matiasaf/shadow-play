import { expect, test } from './fixtures';

// Phone-size walkthrough of the map's touch behavior, recorded as demos/map-mobile.{mp4,gif}.
const phone = { width: 390, height: 844 };
test.use({ viewport: phone, hasTouch: true, isMobile: true, video: { mode: 'on', size: phone } });

// Videos show no fingers: draw a dot wherever a touch lands or moves.
function showTouches() {
  addEventListener('DOMContentLoaded', () => {
    const dot = document.createElement('div');
    dot.style.cssText =
      'position:fixed;top:0;left:0;z-index:2147483647;width:34px;height:34px;margin:-17px 0 0 -17px;' +
      'border-radius:50%;background:rgba(255,255,255,0.45);border:2px solid rgba(255,255,255,0.9);' +
      'pointer-events:none;opacity:0;transition:opacity 0.2s';
    document.body.append(dot);
    const move = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!touch) return;
      dot.style.transform = `translate(${touch.clientX}px, ${touch.clientY}px)`;
      dot.style.opacity = '1';
    };
    addEventListener('touchstart', move, { capture: true, passive: true });
    addEventListener('touchmove', move, { capture: true, passive: true });
    addEventListener('touchend', () => (dot.style.opacity = '0'), { capture: true, passive: true });
  });
}

test('map mobile', async ({ page, pause }) => {
  await page.addInitScript(showTouches);
  await page.goto('/map/');
  await expect(page.locator('#map-workspace')).toHaveAttribute('data-map-ready', 'true');
  await page.locator('.map-toolbar').evaluate((toolbar) => toolbar.scrollIntoView({ block: 'start', behavior: 'instant' }));
  await pause(900);

  // One finger over the map scrolls the page, and the first swipe explains two fingers.
  const cdp = await page.context().newCDPSession(page);
  // Raw touch events: `Input.synthesizeScrollGesture` never settles on Linux CI.
  const swipe = async (y: number, yDistance: number) => {
    const x = 120;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    const steps = 24;
    for (let step = 1; step <= steps; step++) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x, y: Math.round(y + (yDistance * step) / steps) }],
      });
      await page.waitForTimeout(20);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await swipe(620, -260);
  await pause(1400);
  await swipe(320, 260);
  await pause(700);

  // A tap selects a film; the peek bar names it and leads to the details below.
  await page.locator('#graph .node[data-id="film:vertigo"]').tap();
  await expect(page.locator('#map-peek')).toBeVisible();
  await pause(1800);
  await page.locator('#map-peek-details').tap();
  await expect(page.locator('#panel-title')).toBeInViewport();
  await pause(1800);
});
