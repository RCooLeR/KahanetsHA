import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(
  path.resolve(import.meta.dirname, '../../../Kahanets/web/node_modules/playwright'),
);

const root = path.resolve(import.meta.dirname, '..');
const bundle = fs.readFileSync(path.join(root, 'dist/kahanets-card.js'), 'utf8');
const outDir = '/Users/rcooler/Development/AIWork/rcooler/KahanetsHA/2026-12-18-card';
fs.mkdirSync(outDir, { recursive: true });

const cachedChromium = path.join(
  process.env.HOME || '',
  'Library/Caches/ms-playwright/chromium-1169/chrome-mac/Chromium.app/Contents/MacOS/Chromium',
);
const browser = await chromium.launch({
  headless: true,
  executablePath: fs.existsSync(cachedChromium) ? cachedChromium : undefined,
});

try {
  const page = await browser.newPage({ viewport: { width: 440, height: 320 } });
  const inTwoHours = new Date(Date.now() + 135 * 60000).toISOString();
  const inOneHour = new Date(Date.now() + 50 * 60000).toISOString();
  await page.setContent(`
    <!doctype html>
    <body style="margin:0;padding:16px;background:#0e1018">
      <kahanets-card id="card"></kahanets-card>
      <script type="module">${bundle}</script>
    </body>
  `);
  await page.evaluate(({ inTwoHours, inOneHour }) => {
    const el = document.getElementById('card');
    el.setConfig({
      title: 'Каганець · Дім',
      entities: [
        'sensor.kahanets_poe_4_2_outage_hours_today',
        'sensor.kahanets_dtek_kyiv_1_1_outage_hours_today',
      ],
    });
    el.hass = {
      states: {
        'sensor.kahanets_poe_4_2_outage_hours_today': {
          entity_id: 'sensor.kahanets_poe_4_2_outage_hours_today',
          state: '6.0',
          attributes: {
            display_name: 'Дім · 4.2',
            day_status: 'planned',
            emergency: false,
            stale: false,
            power_on: true,
            next_change: inTwoHours,
            turning_off: true,
            today_intervals: [
              { from: '06:00', to: '09:00', start: 360, end: 540, possible: false },
              { from: '15:00', to: '18:00', start: 900, end: 1080, possible: false },
              { from: '21:00', to: '23:00', start: 1260, end: 1380, possible: true },
            ],
          },
        },
        'sensor.kahanets_dtek_kyiv_1_1_outage_hours_today': {
          entity_id: 'sensor.kahanets_dtek_kyiv_1_1_outage_hours_today',
          state: '4.0',
          attributes: {
            display_name: 'Робота · 1.1',
            day_status: 'planned',
            emergency: false,
            stale: false,
            power_on: false,
            next_change: inOneHour,
            turning_off: false,
            today_intervals: [
              { from: '10:00', to: '14:00', start: 600, end: 840, possible: false },
              { from: '19:00', to: '22:00', start: 1140, end: 1320, possible: false },
            ],
          },
        },
      },
    };
  }, { inTwoHours, inOneHour });
  const text = await page.evaluate(() => document.getElementById('card').shadowRoot.textContent);
  assert.ok(text.includes('Дім · 4.2') && text.includes('Робота · 1.1') && text.includes('Світло є'));
  await page.screenshot({ path: path.join(outDir, 'ha-card-dark.png') });
  console.log('KahanetsHA Lovelace card Playwright test passed.');
} finally {
  await browser.close();
}
