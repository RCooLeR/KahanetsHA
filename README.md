# Kahanets (Каганець) for Home Assistant

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Kahanets&repository=KahanetsHA&category=integration)

Home Assistant custom integration (`custom_components/kahanets`, HACS-compatible) and Lovelace card (`custom:kahanets-card`) for hourly power outage schedules across Ukraine, consuming the Kahanets collector (`/v1/index.json`, `/v1/<supplier>/<queue>.json`).

## Installation

### Home Assistant Marketplace / HACS (Recommended)

1. Open Marketplace (Home Assistant 2026.11 and newer) or HACS (earlier supported versions), search for **Kahanets**, and download the integration from the catalog.
2. If it is not listed yet, add `https://github.com/Kahanets/KahanetsHA` under **Custom repositories**, category **Integration**, or use the repository badge above.
3. Restart Home Assistant.
4. Go to **Settings > Devices & Services > Add Integration**, search for **Kahanets**, and configure your provider and queue(s).

### Manual Installation

1. Copy `custom_components/kahanets` into your Home Assistant `config/custom_components/kahanets` directory.
2. Restart Home Assistant and add **Kahanets (Каганець)** via **Settings → Devices & Services**.

### Optional Lovelace Card (`custom:kahanets-card`)

The card is included in the integration. After adding Kahanets, reload the dashboard and select **Kahanets Power Schedule Card** in the card picker, or use \`type: custom:kahanets-card\`. In storage-managed Lovelace, Kahanets registers its own versioned JavaScript module and migrates the previous documented local module URL automatically. Existing card configurations and entity IDs stay unchanged. The visual editor always includes a Queues section: use automatic discovery or select up to six configured queues. It identifies the outage-hours sensors from integration metadata, so HA-assigned, suffixed, or user-renamed IDs work. Unavailable queues remain selectable; missing entities are shown explicitly. The power indication is a schedule forecast, not a measurement of your home electricity supply.

For YAML-managed resources, replace the previous Kahanets resource with:

\`\`\`yaml
lovelace:
  resources:
    - url: /kahanets/kahanets-card.js
      type: module
\`\`\`

Keep your other resources and the mode settings appropriate for your Home Assistant version. Reload resources or restart as required, then reload the dashboard. No manual file copy is required.

## Features

- **Integration (`custom_components/kahanets/`)**:
  - Guided **Region → Provider → Queue** ConfigFlow & OptionsFlow wizard backed by `/v1/index.json` (plus portable `WatchConfig` paste/edit), with full Ukrainian (`uk`) and English (`en`) translations.
  - Conditional `ETag` polling with `User-Agent` & `X-Kahanets-Client: Kahanets (HomeAssistant)` plus local `async_track_point_in_time` wakeups at exact Kyiv switch minutes and Kyiv midnight (`00:00`).
  - Per-queue `DeviceInfo` grouping and 4 entities per queue (up to 6 queues; example IDs below, since HA may assign or rename them):
    - `binary_sensor.kahanets_<slug>_power` (`on`/`off`, `unknown` on unknown/emergency)
    - `binary_sensor.kahanets_<slug>_emergency`
    - `sensor.kahanets_<slug>_next_change` (`timestamp` device class for automations)
    - `sensor.kahanets_<slug>_outage_hours_today` (with `today_intervals`, `tomorrow_intervals`, `tomorrow_day_status`, `tomorrow_outage_hours`, `provider_name`, `emergency_text`)
- **Lovelace Card (`ha-cards/`)**:
  - `<ha-card>` custom element (`custom:kahanets-card`) + visual Lovelace Card Editor (`kahanets-card-editor`), reading only `hass.states`.
  - All 10 official Kahanets color schemes (`polumia`..`neon`, including `okabe` colorblind-safe), 4 appearances (`auto`/`dark`/`black`/`light`), WCAG AA/AAA contrast engine, `@container` responsive layout, Forced Colors Mode support, expandable Today & Tomorrow views, auto-discovery of Kahanets entities, and UK/EN i18n.

## Development and verification

Use Node.js 26 and Python 3.12+ to build and test from this repository alone. The built JavaScript is committed under the integration's www directory; CI checks that rebuilding it leaves no diff.

```powershell
python -m unittest discover -s tests -v
cd ha-cards
npm ci
npm run build
npx playwright install chromium
npm run test:e2e
```
