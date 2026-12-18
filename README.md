# KahanetsHA

Home Assistant custom integration (`custom_components/kahanets`, HACS-compatible) and Lovelace card (`custom:kahanets-card`) consuming the Kahanets collector (`/v1/index.json`, `/v1/<supplier>/<queue>.json`).

## Features

- **Integration (`custom_components/kahanets/`)**:
  - Guided **Region → Provider → Queue** ConfigFlow & OptionsFlow wizard backed by `/v1/index.json` (plus portable `WatchConfig` paste/edit), with full Ukrainian (`uk`) and English (`en`) translations.
  - Conditional `ETag` polling with `User-Agent` & `X-Kahanets-Client: Kahanets (HomeAssistant)` plus local `async_track_point_in_time` wakeups at exact Kyiv switch minutes and Kyiv midnight (`00:00`).
  - Per-queue `DeviceInfo` grouping and 4 canonical entities per queue (up to 6 queues):
    - `binary_sensor.kahanets_<slug>_power` (`on`/`off`, `unknown` on unknown/emergency)
    - `binary_sensor.kahanets_<slug>_emergency`
    - `sensor.kahanets_<slug>_next_change` (`timestamp` device class for automations)
    - `sensor.kahanets_<slug>_outage_hours_today` (with `today_intervals`, `tomorrow_intervals`, `tomorrow_day_status`, `tomorrow_outage_hours`, `provider_name`, `emergency_text`)
- **Lovelace Card (`ha-cards/`)**:
  - `<ha-card>` custom element (`custom:kahanets-card`) + visual Lovelace Card Editor (`kahanets-card-editor`), reading only `hass.states`.
  - All 10 official Kahanets color schemes (`polumia`..`neon`, including `okabe` colorblind-safe), 4 appearances (`auto`/`dark`/`black`/`light`), WCAG AA/AAA contrast engine, `@container` responsive layout, Forced Colors Mode support, expandable Today & Tomorrow views, auto-discovery of Kahanets entities, and UK/EN i18n.

## Verification Without Live HA

```powershell
python -m unittest discover -s tests -v
node ha-cards/scripts/build.mjs
node ha-cards/tests/card.e2e.mjs
```
