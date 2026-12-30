import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(import.meta.dirname, '..');
const bundle = fs.readFileSync(path.resolve(root, '../custom_components/kahanets/www/kahanets-card.js'), 'utf8');

const outDir = process.env.KAHANETS_OUT_DIR || fs.mkdtempSync(path.join(os.tmpdir(), 'kahanets-card-'));
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ headless: true });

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

  // Load the same module twice (distinct script elements): one picker entry.
  await page.addScriptTag({ type: 'module', content: bundle + '\nwindow.secondKahanetsModuleLoaded = true;' });
  await page.waitForFunction(() => window.secondKahanetsModuleLoaded === true);
  const count = await page.evaluate(() => window.customCards.filter((card) => card.type === 'kahanets-card').length);
  assert.equal(count, 1, 'Duplicate module loads must not duplicate the card picker');

  const mockStates = {
    'sensor.kahanets_poe_4_2_outage_hours_today': {
      entity_id: 'sensor.kahanets_poe_4_2_outage_hours_today',
      state: '6.0',
      attributes: {
        supplier: "poe", queue: "4.2",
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
        supplier: "dtek-kyiv", queue: "1.1",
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

  // Renamed/HA-suffixed IDs, metadata in an unavailable state, and legacy v0.2.2
  // attributes. An unrelated sensor with a canonical-looking ID is excluded.
  const old = Object.values(mockStates)[0];
  const renamed = 'sensor.domashnia_cherha';
  const suffixed = 'sensor.kahanets_poe_2_1_outage_hours_today_2';
  const missing = 'sensor.missing_explicit';
  const candidates = {
    [renamed]: { ...old, entity_id: renamed },
    [suffixed]: { entity_id: suffixed, state: 'unavailable', attributes: {
      kahanets_role: 'outage_hours_today', supplier: 'poe', queue: '2.1', display_name: 'Work 2.1',
      power_on: true, next_change: inTwoHours,
    } },
    'sensor.kahanets_fake_outage_hours_today': { state: '12', attributes: { display_name: 123 } },
    'sensor.wrong_role': { ...old, attributes: { ...old.attributes, kahanets_role: 'next_change' } },
    'binary_sensor.fake': { ...old, attributes: { ...old.attributes, kahanets_role: 'outage_hours_today' } },
  };
  const result = await page.evaluate(({ states, renamed, suffixed, missing }) => {
    const card = document.getElementById('card');
    const editor = document.getElementById('editor');
    let emitted;
    editor.addEventListener('config-changed', ev => { emitted = ev.detail.config; });
    const hass = { language: 'en', states, themes: { darkMode: true } };
    card.setConfig({ entities: [] }); card.hass = hass;
    editor.setConfig({ entities: [renamed, missing] }); editor.hass = hass;
    const root = editor.shadowRoot;
    const available = [...root.querySelectorAll('.ed-ent')].map(e => e.dataset.id);
    const stub = card.constructor.getStubConfig(hass);
    const cardText = card.shadowRoot.textContent;
    const selected = root.querySelector(`[data-id="${suffixed}"]`);
    selected.click();
    const selectedIds = emitted.entities;
    const retainedMissing = [...root.querySelectorAll('.ed-ent')].some(e => e.dataset.id === missing && e.checked);
    root.querySelector('#ed-auto').click();
    const auto = emitted.entities;
    editor.setConfig({}); editor.hass = { ...hass, states: {} };
    const emptyDiagnostic = !!root.querySelector('#ed-queue-empty');
    return { available, stub, cardText, selectedIds, retainedMissing, auto, emptyDiagnostic };
  }, { states: candidates, renamed, suffixed, missing });
  assert.deepEqual(new Set(result.available), new Set([renamed, suffixed, missing]));
  assert.deepEqual(new Set(result.stub.entities), new Set([renamed, suffixed]));
  assert.ok(result.cardText.includes('Work 2.1') && result.cardText.includes('Entity unavailable'));
  assert.deepEqual(new Set(result.selectedIds), new Set([renamed, suffixed, missing]));
  assert.ok(result.retainedMissing && result.emptyDiagnostic);
  assert.deepEqual(result.auto, []);

  // A malformed friendly label on an explicitly selected sensor must not crash.
  const malformed = await page.evaluate(() => {
    const el = document.getElementById('card');
    el.setConfig({ entities: ['sensor.invalid_label'] });
    el.hass = { language: 'en', states: { 'sensor.invalid_label': { state: 'unknown', attributes: { display_name: 123 } } } };
    return el.shadowRoot.textContent;
  });
  assert.ok(malformed.includes('sensor.invalid_label'));

  // The six-queue limit and de-duplication are enforced for both UI and card.
  const limit = await page.evaluate(() => {
    const editor = document.getElementById('editor');
    const card = document.getElementById('card');
    const ids = Array.from({ length: 7 }, (_, i) => `sensor.fixture_${i}`);
    const states = Object.fromEntries(ids.map((id, i) => [id, { state: '0', attributes: { kahanets_role: 'outage_hours_today', supplier: 'poe', queue: String(i), display_name: `Q${i}` } }]));
    editor.setConfig({ entities: [...ids.slice(0, 6), ids[0]] });
    editor.hass = { language: 'en', states };
    card.setConfig({ entities: [...ids, ids[0]] }); card.hass = { language: 'en', states };
    return { checked: editor.shadowRoot.querySelectorAll('.ed-ent:checked').length, disabled: editor.shadowRoot.querySelector(`[data-id="${ids[6]}"]`).disabled, rows: card.shadowRoot.querySelectorAll('.row-toggle').length };
  });
  assert.deepEqual(limit, { checked: 6, disabled: true, rows: 6 });

  // Optional fixture is produced by the actual HA runtime matrix (not mocks).
  if (process.env.KAHANETS_HA_STATES) {
    const actual = JSON.parse(fs.readFileSync(process.env.KAHANETS_HA_STATES, 'utf8'));
    const actualResult = await page.evaluate(({ available, unavailable }) => {
      const card = document.getElementById('card');
      const editor = document.getElementById('editor');
      // New card must discover v0.2.2 schedule attributes after an upgrade too.
      const legacy = structuredClone(available);
      for (const state of Object.values(legacy)) delete state.attributes.kahanets_role;
      const check = (states) => {
        const hass = { language: 'en', states };
        card.setConfig({ entities: [] }); card.hass = hass;
        editor.setConfig({ entities: [] }); editor.hass = hass;
        return { ids: card.constructor.getStubConfig(hass).entities, rows: card.shadowRoot.querySelectorAll('.row-toggle').length,
          text: card.shadowRoot.textContent, choices: [...editor.shadowRoot.querySelectorAll('.ed-ent')].map(e => e.dataset.id) };
      };
      return { current: check(available), legacy: check(legacy), unavailable: check(unavailable) };
    }, actual);
    for (const result of Object.values(actualResult)) {
      assert.deepEqual(new Set(result.ids), new Set(Object.keys(actual.available)));
      assert.deepEqual(new Set(result.choices), new Set(Object.keys(actual.available)));
      assert.equal(result.rows, 2);
    }
    assert.ok(actualResult.unavailable.text.includes('Entity unavailable'));
  }

  console.log(`KahanetsHA Lovelace card Playwright E2E passed -> ${outDir}`);
} finally {
  await browser.close();
}
