# KahanetsHA

Home Assistant custom integration (`custom_components/kahanets`, HACS-compatible) and Lovelace card (`custom:kahanets-card`) consuming the Kahanets collector (`/v1/index.json`, `/v1/<supplier>/<queue>.json`).

## Planned Stack

- **Integration (`custom_components/kahanets/`)**: Python 3.13+, HA `DataUpdateCoordinator` polling the collector with `ETag` and `X-Kahanets-Client: Kahanets (HomeAssistant)`, UI Config Flow (supplier/queue picker plus `WatchConfig` import), and local minute-boundary state transitions without extra HTTP requests.
- **Entities per followed queue (up to 6)**:
  - `binary_sensor.kahanets_<queue>_power` (`on`/`off`, `unknown` when schedule day is unknown)
  - `binary_sensor.kahanets_<queue>_emergency`
  - `sensor.kahanets_<queue>_next_change` (timestamp device class for automations)
  - `sensor.kahanets_<queue>_outage_hours_today` (with today/tomorrow interval attributes)
- **Lovelace Card (`ha-cards/`)**: Lit 3, TypeScript, and Vite producing `dist/kahanets-card.js` with content-hashed resource URLs (reading HA entity state and attributes only).

## Target Layout

- `custom_components/kahanets/` — manifest, config flow, coordinator, Kyiv timeline engine, binary sensors, and sensors.
- `tests/` — `pytest` unit and coordinator tests using golden collector fixtures.
- `ha-cards/` — Lit 3 Lovelace card (`custom:kahanets-card`), demo `hass` preview, unit tests, and bundle build.

## Verification Without Live HA

- Python unit and coordinator tests via `pytest` against `kahanets.queue/1` golden fixtures (including DST, `24:00`, emergency, stale, and unknown days).
- Card unit tests, typecheck, lint, build, and Playwright visual verification against mocked `hass` snapshots.
