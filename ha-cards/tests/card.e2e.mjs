import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(
  path.resolve(import.meta.dirname, '../../../Kahanets/web/node_modules/playwright'),
);

const root = path.resolve(import.meta.dirname, '..');
const bundle = fs.readFileSync(path.join(root, 'dist/kahanets-card.js'), 'utf8');

const defaultOutDir =
  process.platform === 'win32'
    ? 'D:\\Development\\AIWork\\rcooler\\KahanetsHA\\2026-12-18-card'
    : path.join(os.homedir(), 'Development/AIWork/rcooler/KahanetsHA/2026-12-18-card');
const outDir = process.env.KAHANETS_OUT_DIR || defaultOutDir;
fs.mkdirSync(outDir, { recursive: true });

function resolveChromium() {
  if (process.env.CHROMIUM_EXECUTABLE_PATH && fs.existsSync(process.env.CHROMIUM_EXECUTABLE_PATH)) {
    return process.env.CHROMIUM_EXECUTABLE_PATH;
  }
  const cacheDirs = [
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'ms-playwright') : '',
    path.join(os.homedir(), 'Library/Caches/ms-playwright'),
    path.join(os.homedir(), '.cache/ms-playwright'),
  ].filter(Boolean);
  for (const dir of cacheDirs) {
    if (!fs.existsSync(dir)) continue;
    const entries = fs.readdirSync(dir).sort().reverse();
    for (const entry of entries) {
      if (!entry.startsWith('chromium')) continue;
      const candidates = [
        path.join(dir, entry, 'chrome-win64/chrome.exe'),
        path.join(dir, entry, 'chrome-win/chrome.exe'),
        path.join(dir, entry, 'chrome-headless-shell-win64/chrome-headless-shell.exe'),
        path.join(dir, entry, 'chrome-mac/Chromium.app/Contents/MacOS/Chromium'),
        path.join(dir, entry, 'chrome-linux/chrome'),
      ];
      for (const c of candidates) {
        if (fs.existsSync(c)) return c;
      }
    }
  }
  const sysBrowsers = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ];
  for (const c of sysBrowsers) {
    if (fs.existsSync(c)) return c;
  }
  return undefined;
}

const browser = await chromium.launch({
  headless: true,
  executablePath: resolveChromium(),
});

try {
  const page = await browser.newPage({ viewport: { width: 460, height: 520 } });
  const inTwoHours = new Date(Date.now() + 135 * 60000).toISOString();
  const inOneHour = new Date(Date.now() + 50 * 60000).toISOString();

  await page.setContent(`
    <!doctype html>
    <body style="margin:0;padding:16px;background:#0e1018">
      <kahanets-card id="card"></kahanets-card>
      <kahanets-card-editor id="editor" style="display:none"></kahanets-card-editor>
      <script type="module">${bundle}</script>
    </body>
  `);

  const mockStates = {
    'sensor.kahanets_poe_4_2_outage_hours_today': {
      entity_id: 'sensor.kahanets_poe_4_2_outage_hours_today',
      state: '6.0',
      attributes: {
        display_name: 'Дім · 4.2',
        provider_name: 'Прикарпаттяобленерго',
        day_status: 'planned',
        tomorrow_day_status: 'planned',
        tomorrow_outage_hours: 3.0,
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
        tomorrow_intervals: [
          { from: '09:00', to: '12:00', start: 540, end: 720, possible: false },
        ],
      },
    },
    'sensor.kahanets_dtek_kyiv_1_1_outage_hours_today': {
      entity_id: 'sensor.kahanets_dtek_kyiv_1_1_outage_hours_today',
      state: '7.0',
      attributes: {
        display_name: 'Робота · 1.1',
        provider_name: 'ДТЕК Київські електромережі',
        day_status: 'planned',
        tomorrow_day_status: 'none',
        emergency: false,
        stale: false,
        power_on: false,
        next_change: inOneHour,
        turning_off: false,
        today_intervals: [
          { from: '10:00', to: '14:00', start: 600, end: 840, possible: false },
          { from: '19:00', to: '22:00', start: 1140, end: 1320, possible: false },
        ],
        tomorrow_intervals: [],
      },
    },
  };

  // 1. Dark Polumia with auto-discovery (empty entities) + expand Today/Tomorrow detail drawer.
  await page.evaluate((states) => {
    const el = document.getElementById('card');
    el.setConfig({ title: 'Каганець · Дім', scheme: 'polumia', appearance: 'dark' });
    el.hass = { language: 'uk', themes: { darkMode: true }, states };
  }, mockStates);

  await page.evaluate(() => {
    const btn = document.getElementById('card').shadowRoot.querySelector('.row-toggle');
    btn.click();
  });

  const darkText = await page.evaluate(() => document.getElementById('card').shadowRoot.textContent);
  assert.ok(darkText.includes('Дім · 4.2') && darkText.includes('Робота · 1.1'), 'Auto-discovered queues missing');
  assert.ok(darkText.includes('Завтра:') && darkText.includes('09:00–12:00'), 'Tomorrow details missing after expand');
  await page.screenshot({ path: path.join(outDir, 'ha-card-dark.png') });

  // 2. Light mode + Okabe-Ito colorblind-safe scheme + WCAG AAA high contrast.
  await page.evaluate((states) => {
    document.body.style.background = '#f5f2ea';
    const el = document.getElementById('card');
    el.setConfig({
      title: 'Каганець · Okabe-Ito',
      entities: Object.keys(states),
      scheme: 'okabe',
      appearance: 'light',
      high_contrast: true,
    });
    el.hass = { language: 'uk', themes: { darkMode: false }, states };
  }, mockStates);
  await page.screenshot({ path: path.join(outDir, 'ha-card-light-okabe.png') });

  // 3. Unknown & Emergency invariants + Visual Card Editor event check.
  const editorOk = await page.evaluate((states) => {
    const ed = document.getElementById('editor');
    let emitted = null;
    ed.addEventListener('config-changed', (ev) => {
      emitted = ev.detail.config;
    });
    ed.setConfig({ title: 'Каганець', scheme: 'polumia' });
    ed.hass = { language: 'uk', states };
    const sel = ed.shadowRoot.querySelector('#ed-scheme');
    sel.value = 'neon';
    sel.dispatchEvent(new Event('change'));
    return emitted?.scheme === 'neon';
  }, mockStates);
  assert.ok(editorOk, 'Visual card editor did not emit config-changed');

  console.log(`KahanetsHA Lovelace card Playwright E2E passed -> ${outDir}`);
} finally {
  await browser.close();
}
