import { test, expect } from '@playwright/test';

// Smoke test: the app boots, modules load, no console/CSP errors, modes switch.
test('app loads, renders the map and switches modes without errors', async ({ page }) => {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto('/index.html');

  // Title + sidebar present.
  await expect(page.locator('#brand h1')).toHaveText('HF Range Planner');
  // Band toggle chips populated from bands.js.
  await expect(page.locator('#band-toggles .band-chip')).toHaveCount(11);
  // Station selects populated from bands.js / antenna.js / noise.js.
  await expect(page.locator('#in-mode option')).toHaveCount(5);
  await expect(page.locator('#in-ant option')).toHaveCount(4);
  await expect(page.locator('#in-noise option')).toHaveCount(4);
  // Leaflet map initialised (the leaflet-container class lands on #map itself).
  await expect(page.locator('#map.leaflet-container')).toBeVisible();
  await expect(page.locator('#map .leaflet-tile-pane')).toHaveCount(1);

  // Typing a Maidenhead locator places the TX and shows its coordinates + locator.
  await page.fill('#loc-tx', 'JO01ab');
  await page.press('#loc-tx', 'Enter');
  await expect(page.locator('#tx-coords')).toContainText('JO01ab');
  // Best-band view renders without errors and the station summary is filled in.
  await page.click('#view-best');
  await expect(page.locator('#view-best')).toHaveClass(/active/);
  await expect(page.locator('#station-summary')).toContainText('W');
  // The view is mirrored into the URL so it can be shared.
  await expect.poll(() => page.evaluate(() => location.hash)).toContain('tx=');

  // Time bar and layer toggles live on the map; About opens as a dialog.
  await expect(page.locator('#map-wrap #timebar')).toBeVisible();
  await expect(page.locator('#map .leaflet-control.layer-btns')).toBeVisible();
  await page.click('#btn-about');
  await expect(page.locator('#about')).toBeVisible();
  await page.click('#btn-about-close');
  await expect(page.locator('#about')).toBeHidden();

  // Switch to Path mode, set A and B, run Recommend band, and verify toggle-off.
  await page.click('#tab-path');
  await expect(page.locator('#mode-path')).toBeVisible();
  await expect(page.locator('#mode-coverage')).toBeHidden();

  await page.fill('#loc-a', 'JO01ab');
  await page.press('#loc-a', 'Enter');
  await page.fill('#loc-b', 'FN31pr');
  await page.press('#loc-b', 'Enter');
  await page.click('#btn-run-path');
  await expect(page.locator('#path-results .band-row')).toHaveCount(11);
  await expect(page.locator('#path-results .bandchart')).toBeVisible();
  await expect(page.locator('#path-overlay-bar')).toBeHidden();

  // Tap a band row to select its overlay, then tap again to deselect it.
  const row20 = page.locator('#path-results .band-row[data-band="20m"]');
  await row20.click();
  await expect(row20).toHaveClass(/selected/);
  await expect(page.locator('#path-overlay-bar')).toBeVisible();
  await row20.click();
  await expect(row20).not.toHaveClass(/selected/);
  await expect(page.locator('#path-overlay-bar')).toBeHidden();

  // Mobile viewport check: Conditions and Your station remain reachable when Path results are shown.
  await page.setViewportSize({ width: 390, height: 844 });
  const stationBtn = page.locator('#panel-station .panel-head-btn');
  await stationBtn.scrollIntoViewIfNeeded();
  await expect(stationBtn).toBeVisible();
  await stationBtn.click();
  await expect(page.locator('#panel-station')).toHaveClass(/collapsed/);

  // Ignore third-party tile/data fetch errors and benign meta-CSP notices;
  // fail only on genuine app errors (including CSP inline-style violations).
  const appErrors = errors.filter((e) =>
    !/tile\.openstreetmap|services\.swpc|prop\.kc2g|raw\.githubusercontent|favicon|status of 404/i.test(e) &&
    !/delivered via a <meta> element/i.test(e));
  expect(appErrors, appErrors.join('\n')).toHaveLength(0);
});
